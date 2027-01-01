// Cache-aware compaction on a session's worker: a large idle conversation is compacted right before its prompt cache
// expires, when its model's prices say that pays off (`economics.ts`), and every compaction while the cache is warm
// takes its summary from the cache (`tail-summary.ts`).
//
// Each request of a conversation's generation is remembered (Durable's `beforeRequest` for the messages it is built
// from, `beforeProviderRequest` for the body as sent, `afterResponse` for its size), replacing the one before. When a
// top-level conversation's run ends (`onRunEnd`), the countdown starts: it fires shortly before the cache entry is
// estimated to expire (`cache-expiry.ts`) and compacts the conversation, if it is still idle then and still on the
// same model. The conversation's next request ends the countdown, as does any compaction of it. A subagent's
// conversation gets no countdown: nobody continues it once its run ended. An armed countdown keeps the worker alive.
//
// Every compaction of a conversation (this plugin's, a person's `/compact`, Durable's threshold) asks `beforeCompact`:
// while the last request's cache entry is estimated warm, the summary is asked at the tail of that request; when that
// can't be done or fails, Durable's own summarizer runs. A context overflow gets none: its last request was too large.
// Nothing is durable: a reload or the worker's stop ends every countdown, and the next answer starts one again.

import { isDeepStrictEqual } from "node:util";
import { BACKGROUND_CONTEXT, type Context, reportError } from "@earendil-works/pi-roam/v1";
import {
	type Api,
	type AssistantMessage,
	CompactionTask,
	type ConversationId,
	type Extension,
	GenerationTask,
	type Harness,
	type HookApi,
	hook,
	LiveDoc,
	type Message,
	type Model,
	recordUsage,
} from "@earendil-works/pi-roam/v1/worker";
import { topLevel } from "@earendil-works/pi-roam/v1/worker/harness";
import { cacheExpiry, type Retention } from "./cache-expiry.ts";
import { evaluateCompaction } from "./economics.ts";
import { appendToBody, retentionOf, summaryOf, summaryRequest, tailSupported } from "./tail-summary.ts";

/** What the compaction reads and does outside itself; the worker facet binds it to the session's harness. */
export type CompactionHost = {
	/** The session's Durable harness (`undefined`: not open, or closing). */
	harness(): Harness | undefined;
	/** Counts the armed countdowns: a count keeps the worker alive. */
	busy(delta: number): void;
};

/** A conversation's last request: what it was built from, what was sent, and how large it was. */
type Track = {
	readonly conversationId: ConversationId;
	/** The harness the request ran in: a countdown acts only while it is the session's. */
	readonly harness: Harness;
	/** The conversation's messages the request was built from. */
	readonly messages: readonly Message[];
	/** The request as the provider got it; `undefined` until its body was built. */
	sent?: Sent;
	/** The prompt the next request starts from (the request's prompt and its answer); `undefined` until it answered. */
	promptTokens?: number;
	/** The countdown, or the forgetting of a track without one at its cache entry's expiry. */
	timer?: ReturnType<typeof setTimeout>;
	/** Whether `timer` is a countdown: counted as busy. */
	armed: boolean;
};

/** A request as sent: its model, its body in the API's format, its cache retention and when it was sent. */
type Sent = {
	readonly model: Model<Api>;
	readonly body: unknown;
	readonly retention: Retention;
	readonly sentAt: number;
};

/** How long before the estimated expiry the countdown compacts: the summary request must reach a warm cache. */
const COUNTDOWN_LEAD_MS = 60_000;

/** How long before the estimated expiry a summary request is no longer sent to the cache. */
const SEND_MARGIN_MS = 20_000;

/** The cache-aware compaction of a session's worker (see the file's head). */
export class CacheAwareCompaction {
	readonly #host: CompactionHost;
	readonly #tracks = new Map<ConversationId, Track>();
	#closed = false;
	/** Durable's hooks, one array for every give. */
	readonly hooks: Extension["hooks"];

	/** The compaction bound to `host`. */
	constructor(host: CompactionHost) {
		this.#host = host;
		this.hooks = [
			hook(GenerationTask, {
				beforeRequest: (request, api) => {
					this.#request(api.conversationId, request.messages);
					return undefined;
				},
				beforeProviderRequest: (request, api) => {
					this.#sent(api.conversationId, request.model, request.payload);
					return undefined;
				},
				afterResponse: (message, api) => {
					this.#answered(api.conversationId, message);
				},
				onRunEnd: (_end, api) => {
					const track = this.#tracks.get(api.conversationId);
					if (track !== undefined) void this.#settle(track);
				},
			}),
			hook(CompactionTask, {
				beforeCompact: (compaction, api, context) => this.#compacting(compaction, api, context),
			}),
		];
	}

	/** Forgets the tracks of a harness that is no longer the session's open one: told at each change of it. */
	reconcile(): void {
		const harness = this.#host.harness();
		for (const track of [...this.#tracks.values()]) {
			if (track.harness !== harness) this.#drop(track);
		}
	}

	/** Ends every countdown and tracks nothing from then on; the host is told nothing, its busy count went with it. */
	close(): void {
		this.#closed = true;
		for (const track of this.#tracks.values()) clearTimeout(track.timer);
		this.#tracks.clear();
	}

	/** A request of `conversationId` built from `messages`: it replaces the one before, ending its countdown. */
	#request(conversationId: ConversationId, messages: readonly Message[]): void {
		const before = this.#tracks.get(conversationId);
		if (before !== undefined) this.#drop(before);
		const harness = this.#host.harness();
		if (this.#closed || harness === undefined) return;
		this.#tracks.set(conversationId, { conversationId, harness, messages, armed: false });
	}

	/** The body of `conversationId`'s request, as sent with `model`; a retry's replaces the attempt's before. */
	#sent(conversationId: ConversationId, model: Model<Api>, body: unknown): void {
		const track = this.#tracks.get(conversationId);
		if (track === undefined) return;
		track.sent = { model, body, retention: retentionOf(model.api, body), sentAt: Date.now() };
	}

	/** `conversationId`'s request answered `message`: its size is known; a failed or aborted one is forgotten. */
	#answered(conversationId: ConversationId, message: AssistantMessage): void {
		const track = this.#tracks.get(conversationId);
		if (track === undefined) return;
		if (message.stopReason === "error" || message.stopReason === "aborted") {
			this.#drop(track);
			return;
		}
		const { input, cacheRead, cacheWrite, output } = message.usage;
		track.promptTokens = input + cacheRead + cacheWrite + output;
	}

	/**
	 * `track`'s conversation's run ended: a top-level conversation whose compaction pays off gets its countdown; any
	 * other track is kept until its cache entry expires (a compaction by hand meanwhile still takes the cache's summary).
	 */
	async #settle(track: Track): Promise<void> {
		const { sent, promptTokens } = track;
		if (sent === undefined || promptTokens === undefined) {
			this.#drop(track);
			return;
		}
		let top: boolean;
		try {
			top = await topLevel(
				{ commit: track.harness.commit.bind(track.harness), conversationId: track.conversationId },
				BACKGROUND_CONTEXT,
			);
		} catch (error) {
			// A harness closing refuses its reads: that ends the track, no failure.
			if (this.#host.harness() === track.harness)
				reportError("compaction: reading whether a conversation is top-level", error, BACKGROUND_CONTEXT);
			this.#drop(track);
			return;
		}
		if (!this.#current(track)) return;
		if (!top || !evaluateCompaction(sent.model, promptTokens).worth) {
			this.#forgetAtExpiry(track);
			return;
		}
		track.armed = true;
		this.#host.busy(1);
		const due = expiryOf(track) - COUNTDOWN_LEAD_MS - Date.now();
		track.timer = setTimeout(() => void this.#fire(track), Math.max(0, due));
	}

	/**
	 * `track`'s countdown is due: compacts its conversation while the cache is still warm, the conversation idle (no
	 * run, no compaction under way) and on the request's model. The track stays for the compaction's `beforeCompact`,
	 * which asks the summary from the cache, and is forgotten at its expiry if no compaction asked.
	 */
	async #fire(track: Track): Promise<void> {
		const { conversationId, harness, sent } = track;
		let compacting = false;
		try {
			if (!this.#current(track) || sent === undefined || !this.#warm(track)) return;
			if (this.#host.harness() !== harness) return;
			const live = await harness.snapshot(LiveDoc, conversationId, BACKGROUND_CONTEXT);
			if (live?.run !== undefined || live?.compactions !== undefined) return;
			const conversation = await harness.conversation(conversationId, BACKGROUND_CONTEXT);
			if (conversation === undefined) return;
			const { model } = await conversation.agent(BACKGROUND_CONTEXT);
			if (model?.provider !== sent.model.provider || model.modelId !== sent.model.id) return;
			// A request that started meanwhile replaced the track: the conversation isn't idle.
			if (!this.#current(track)) return;
			this.#forgetAtExpiry(track);
			compacting = true;
			await conversation.compact(undefined, BACKGROUND_CONTEXT);
		} catch (error) {
			// A harness closing refuses its reads: no failure.
			if (this.#host.harness() === harness)
				reportError("compaction: compacting an idle conversation", error, BACKGROUND_CONTEXT);
		} finally {
			if (!compacting) this.#drop(track);
		}
	}

	/**
	 * Durable's `beforeCompact`: the summary from the cache while the conversation's last request is warm and can be
	 * replayed (see the file's head); `undefined` lets Durable summarize. Ends the conversation's track either way: the
	 * compaction replaces the messages its request was built from.
	 */
	async #compacting(
		compaction: { readonly reason: string; readonly instructions?: string },
		api: HookApi,
		context: Context,
	): Promise<{ readonly kind: "summary"; readonly summary: string } | undefined> {
		const track = this.#tracks.get(api.conversationId);
		if (track === undefined) return undefined;
		this.#drop(track);
		const { sent } = track;
		if (sent === undefined || compaction.reason === "overflow" || !this.#warm(track)) return undefined;
		if (!tailSupported(sent.model.api)) return undefined;
		try {
			const summary = await this.#summarize(track, sent, compaction.instructions, api, context);
			return summary === undefined ? undefined : { kind: "summary", summary };
		} catch (error) {
			if (context.abortSignal?.aborted !== true)
				reportError("compaction: a summary from the prompt cache", error, BACKGROUND_CONTEXT);
			return undefined;
		}
	}

	/**
	 * Asks `track`'s conversation's summary at the tail of its last request `sent`, when the conversation is still on
	 * that model and its context still starts with the request's messages; records what it cost.
	 */
	async #summarize(
		track: Track,
		sent: Sent,
		instructions: string | undefined,
		api: HookApi,
		context: Context,
	): Promise<string | undefined> {
		const { model, body } = sent;
		const agent = await api.agent(context);
		if (agent.model?.provider !== model.provider || agent.model.modelId !== model.id) return undefined;
		const conversation = await track.harness.conversation(track.conversationId, context);
		if (conversation === undefined) return undefined;
		const current = (await conversation.context(context)).messages;
		if (!startsWith(current, track.messages)) return undefined;
		const appended = [...current.slice(track.messages.length), summaryRequest(instructions, Date.now())];
		const answer = await api.models.completeSimple(
			model,
			{ messages: appended },
			{
				signal: context.abortSignal,
				// A replay: it must not replace the conversation's server-side continuation state.
				disableContinuation: true,
				onPayload: (built) => {
					const merged = appendToBody(model.api, body, built);
					// Sending the built body would summarize only the appended messages.
					if (merged === undefined) throw new Error("compaction: the request body has no messages to append to");
					return merged;
				},
			},
		);
		await this.#record(track, answer);
		return summaryOf(answer);
	}

	/** Adds the summary request's spend to the conversation's usage, as Durable records its own summary's. */
	async #record(track: Track, { provider, model, usage }: AssistantMessage): Promise<void> {
		if (this.#host.harness() !== track.harness) return;
		try {
			await track.harness.commit(
				(tx) => recordUsage(tx, track.conversationId, "models", `${provider}/${model}`, usage),
				BACKGROUND_CONTEXT,
			);
		} catch (error) {
			reportError("compaction: recording a summary request's spend", error, BACKGROUND_CONTEXT);
		}
	}

	/** Whether `track`'s request's cache entry is estimated warm long enough for a summary request now. */
	#warm(track: Track): boolean {
		return track.sent !== undefined && Date.now() + SEND_MARGIN_MS < expiryOf(track);
	}

	/** Ends `track`'s countdown, if armed, and forgets it once its cache entry expired. */
	#forgetAtExpiry(track: Track): void {
		clearTimeout(track.timer);
		if (track.armed) {
			track.armed = false;
			this.#host.busy(-1);
		}
		track.timer = setTimeout(() => this.#drop(track), Math.max(0, expiryOf(track) - Date.now()));
	}

	/** Whether `track` is still its conversation's. */
	#current(track: Track): boolean {
		return this.#tracks.get(track.conversationId) === track;
	}

	/** Forgets `track`: its timer cleared, its countdown no longer counted. */
	#drop(track: Track): void {
		if (!this.#current(track)) return;
		this.#tracks.delete(track.conversationId);
		clearTimeout(track.timer);
		if (track.armed) this.#host.busy(-1);
	}
}

/** When `track`'s request's cache entry is estimated to expire (0: not sent yet). */
function expiryOf({ sent, promptTokens }: Track): number {
	if (sent === undefined) return 0;
	return cacheExpiry(sent.model, sent.retention, promptTokens ?? 0, sent.sentAt);
}

/** Whether `current` starts with `sent`, message by message (the same objects, or equal ones). */
function startsWith(current: readonly Message[], sent: readonly Message[]): boolean {
	return (
		current.length >= sent.length &&
		sent.every((message, at) => current[at] === message || isDeepStrictEqual(current[at], message))
	);
}
