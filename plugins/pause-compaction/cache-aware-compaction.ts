// Cache-aware compaction on a session's worker: a large idle conversation is compacted right before its prompt cache
// expires, when its model's prices say that pays off (`economics.ts`), and every compaction while the cache is warm
// takes its summary from the cache (`tail-summary.ts`).
//
// This is a fork of https://github.com/mitsuhiko/pi-compaction by Armin Ronacher, at commit cc1227e. What differs: the
// size from which a conversation is compacted is a setting, subagents get a countdown too, a conversation must be at rest
// (`at-rest.ts`), a model without a known cache lifetime gets nothing, people's words are kept exactly
// (`kept-words.ts`), and what a compaction came to is shown and counted (`results.ts`).
//
// Each request of a conversation's generation is remembered (Durable's `beforeRequest` for the messages it is built
// from, `beforeProviderRequest` for the body as sent, `afterResponse` for its size), replacing the one before. When a
// conversation's run ends (`onRunEnd`), the countdown starts: it fires shortly before the cache entry is estimated to
// expire (`cache-expiry.ts`) and compacts the conversation, if the cache is surely still there, by the clock and the
// refreshes really made, the conversation at rest and still on the same model. The
// conversation's next request ends the countdown, as does any compaction of it. An armed countdown keeps the worker
// alive.
//
// Every compaction of a conversation (this plugin's, a person's `/compact`, Durable's threshold) asks `beforeCompact`:
// while the last request's cache entry is estimated warm, the summary is asked at the tail of that request; when that
// can't be done or fails, Durable's own summarizer runs; in a pause nothing is compacted then, as that one reads the
// whole conversation uncached. Durable starts a compaction whatever runs, and runs it again after a restart, when
// nothing is known of it here. So one of a pause carries a mark (`PAUSE`), and its hook checks once more that the
// conversation rests. A context overflow gets none: its last request was too large.
// Nothing is durable: a reload or the worker's stop ends every countdown, and the next answer starts one again.

import { isDeepStrictEqual } from "node:util";
import { BACKGROUND_CONTEXT, type Context, reportError } from "@earendil-works/pi-roam/v1";
import {
	type Api,
	type AssistantMessage,
	type CompactionResult,
	CompactionTask,
	type Conversation,
	type ConversationId,
	type EntryId,
	type Extension,
	GenerationTask,
	type Harness,
	type HookApi,
	hook,
	type Message,
	type Model,
	recordUsage,
	type TaskId,
	UsageDoc,
} from "@earendil-works/pi-roam/v1/worker";
import { topLevel } from "@earendil-works/pi-roam/v1/worker/harness";
import { cacheExpiry, promptOf, type Retention, refreshesMade, refreshesPlanned } from "./cache-expiry.ts";
import { evaluateCompaction } from "./economics.ts";
import { keptWords } from "./kept-words.ts";
import type { Counting, Period } from "./results.ts";
import { appendToBody, retentionOf, summaryOf, summaryRequest, tailSupported } from "./tail-summary.ts";

/** What the compaction reads and does outside itself; the worker facet binds it to the session's harness. */
export type CompactionHost = {
	/** The session's Durable harness (`undefined`: not open, or closing). */
	harness(): Harness | undefined;
	/** Counts the armed countdowns: a count keeps the worker alive. */
	busy(delta: number): void;
	/** From how many tokens a conversation is compacted in a pause; `undefined`: nothing is done here. */
	tokens(): number | undefined;
	/** Whether the cache warming of model provider `provider` is on. */
	warming(provider: string): boolean;
	/** Whether nothing in `conversationId` runs, waits or is asked (`at-rest.ts`). */
	atRest(
		harness: Harness,
		conversationId: ConversationId,
		own: TaskId | undefined,
		context: Context,
	): Promise<boolean>;
	/** Where a compaction that starts now is counted. */
	period(): Period | undefined;
	/** Counts `counted` at `at`. */
	count(at: Period, counted: Counting["counted"]): void;
	/** Told of each compaction in a pause. */
	compacted(result: PauseResult): Promise<void>;
	/** Told of each answer of a conversation. */
	answered(harness: Harness, conversationId: ConversationId, model: Model<Api>, message: AssistantMessage): void;
};

/** A compaction in a pause: the conversation's size before, what the summary cost and when the cache would have expired. */
export type PauseResult = {
	readonly harness: Harness;
	readonly conversationId: ConversationId;
	readonly model: Model<Api>;
	readonly promptTokens: number;
	readonly spent: number;
	readonly expiresAt: number;
	/** Where it is counted. */
	readonly at: Period;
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
	/** The request's prompt without its answer, which is what a refresh sends again. */
	sentTokens: number;
	/** What Pi books the model's spend under: the provider's type, where the model names the provider in Pi. */
	spentAs: string;
	/**
	 * The refreshes cache warming is expected to send (none for a subagent, or where it is off), and the
	 * prompt tokens the conversation's model had counted before them.
	 */
	refreshes: number;
	before: number;
	/** Set once its countdown compacts it. */
	pause?: { readonly at: Period; spent?: number };
};

/**
 * A request as sent: its model, its body in the API's format, its cache retention and when it was sent, by the wall
 * clock and by the process's own, which nobody sets.
 */
type Sent = {
	readonly model: Model<Api>;
	readonly body: unknown;
	readonly retention: Retention;
	readonly sentAt: number;
	readonly sentAtOwn: number;
};

/** How long before the estimated expiry the countdown compacts: the summary request must reach a warm cache. */
const COUNTDOWN_LEAD_MS = 60_000;

/** How long before the estimated expiry a summary request is no longer sent to the cache. */
const SEND_MARGIN_MS = 20_000;

/** The instructions of a compaction in a pause, by which its hook knows it: only the plugin gives them. */
const PAUSE = "The conversation paused, and its prompt cache is about to expire.";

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
		this.#tracks.set(conversationId, {
			conversationId,
			harness,
			messages,
			armed: false,
			sentTokens: 0,
			spentAs: "",
			refreshes: 0,
			before: 0,
		});
	}

	/** The body of `conversationId`'s request, as sent with `model`; a retry's replaces the attempt's before. */
	#sent(conversationId: ConversationId, model: Model<Api>, body: unknown): void {
		const track = this.#tracks.get(conversationId);
		if (track === undefined) return;
		track.sent = {
			model,
			body,
			retention: retentionOf(model.api, body),
			sentAt: Date.now(),
			sentAtOwn: performance.now(),
		};
	}

	/** `conversationId`'s request answered `message`: its size is known; a failed or aborted one is forgotten. */
	#answered(conversationId: ConversationId, message: AssistantMessage): void {
		const track = this.#tracks.get(conversationId);
		if (track === undefined) return;
		if (message.stopReason === "error" || message.stopReason === "aborted") {
			this.#drop(track);
			return;
		}
		track.sentTokens = promptOf(message.usage);
		track.spentAs = `${message.provider}/${message.model}`;
		track.promptTokens = track.sentTokens + message.usage.output;
		if (track.sent !== undefined) this.#host.answered(track.harness, conversationId, track.sent.model, message);
	}

	/**
	 * `track`'s conversation's run ended: a conversation large enough, whose compaction pays off, gets its countdown; any
	 * other track is kept until its cache entry expires (a compaction by hand meanwhile still takes the cache's summary).
	 */
	async #settle(track: Track): Promise<void> {
		const { sent, promptTokens } = track;
		if (sent === undefined || promptTokens === undefined) {
			this.#drop(track);
			return;
		}
		try {
			if ((await this.#top(track, BACKGROUND_CONTEXT)) && this.#host.warming(sent.model.provider)) {
				track.before = await promptsSent(track);
				track.refreshes = refreshesPlanned(sent.model, sent.retention, track.sentTokens);
			}
		} catch (error) {
			// A harness closing refuses its reads: that ends the track, no failure.
			if (this.#host.harness() === track.harness)
				reportError("compaction: reading whether a conversation is top-level", error, BACKGROUND_CONTEXT);
			this.#drop(track);
			return;
		}
		if (!this.#current(track)) return;
		const from = this.#host.tokens();
		const expiry = expiryOf(track, track.refreshes);
		const worth = from !== undefined && promptTokens >= from && evaluateCompaction(sent.model, promptTokens).worth;
		if (!worth || expiry === undefined || !tailSupported(sent.model.api)) {
			this.#forgetAtExpiry(track);
			return;
		}
		track.armed = true;
		this.#host.busy(1);
		const due = expiry - COUNTDOWN_LEAD_MS - Date.now();
		track.timer = setTimeout(() => void this.#fire(track), Math.max(0, due));
	}

	/**
	 * `track`'s countdown is due: compacts its conversation while the cache is still warm, the conversation at rest, on
	 * the request's model and the setting still on. The track stays for the compaction's `beforeCompact`, which asks the
	 * summary from the cache, and is forgotten at its expiry if no compaction asked.
	 */
	async #fire(track: Track): Promise<void> {
		const { conversationId, harness, sent } = track;
		let compacting = false;
		try {
			const expiresAt = await provenExpiry(track);
			if (!this.#current(track) || sent === undefined || !warm(sent, expiresAt)) return;
			if (this.#host.harness() !== harness) return;
			const from = this.#host.tokens();
			if (from === undefined || (track.promptTokens ?? 0) < from) return;
			const at = this.#host.period();
			if (at === undefined) return;
			if (!(await this.#host.atRest(harness, conversationId, undefined, BACKGROUND_CONTEXT))) return;
			const conversation = await harness.conversation(conversationId, BACKGROUND_CONTEXT);
			if (conversation === undefined) return;
			const { model } = await conversation.agent(BACKGROUND_CONTEXT);
			if (model?.provider !== sent.model.provider || model.modelId !== sent.model.id) return;
			// A request that started meanwhile replaced the track: the conversation isn't idle.
			if (!this.#current(track)) return;
			this.#forgetAtExpiry(track);
			compacting = true;
			track.pause = { at };
			const task = await conversation.compact(PAUSE, BACKGROUND_CONTEXT);
			const { outcome } = (await harness.waitForTask(task, BACKGROUND_CONTEXT)).state;
			// No summary was asked: there was nothing to cut, work began first, or another plugin's hook gave one.
			if (track.pause.spent === undefined) return;
			// The summary failed, a person cancelled it, or it came too late.
			if (outcome.status !== "completed" || !(await placed(harness, conversation, outcome.result))) {
				this.#host.count(at, { failed: 1 });
				return;
			}
			this.#host.count(at, { compactions: 1, tokens: track.promptTokens ?? 0 });
			await this.#host.compacted({
				harness,
				conversationId,
				model: sent.model,
				promptTokens: track.promptTokens ?? 0,
				spent: track.pause.spent,
				expiresAt,
				at,
			});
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
	 * compaction replaces the messages its request was built from. In a pause it is this summary or none.
	 */
	async #compacting(
		compaction: { readonly reason: string; readonly firstKept: EntryId; readonly instructions?: string },
		api: HookApi,
		context: Context,
	): Promise<{ readonly kind: "summary"; readonly summary: string } | { readonly kind: "decline" } | undefined> {
		const pausing = compaction.reason === "manual" && compaction.instructions === PAUSE;
		const otherwise = pausing ? ({ kind: "decline" } as const) : undefined;
		const track = this.#tracks.get(api.conversationId);
		// Without `pause`: a request since then, or a compaction begun before a restart.
		if (track === undefined || (pausing && track.pause === undefined)) return otherwise;
		this.#drop(track);
		const { sent } = track;
		if (this.#host.tokens() === undefined) return otherwise;
		if (sent === undefined || compaction.reason === "overflow" || !tailSupported(sent.model.api)) return otherwise;
		try {
			if (!warm(sent, await provenExpiry(track))) return otherwise;
			if (pausing && !(await this.#stillRests(track, api, context))) return otherwise;
			const instructions = pausing ? undefined : compaction.instructions;
			const summary = await this.#summarize(track, sent, instructions, pausing, api, context);
			if (summary === undefined) return otherwise;
			const words = await this.#keptWords(track, compaction.firstKept, api, context);
			return { kind: "summary", summary: words === undefined ? summary : `${summary}\n\n${words}` };
		} catch (error) {
			if (context.abortSignal?.aborted !== true)
				reportError("compaction: a summary from the prompt cache", error, BACKGROUND_CONTEXT);
			return otherwise;
		}
	}

	/** Whether nothing began in `track`'s conversation since its pause's compaction was started. */
	async #stillRests({ harness, conversationId }: Track, api: HookApi, context: Context): Promise<boolean> {
		const rests = await this.#host.atRest(harness, conversationId, api.taskId, context);
		// A request made meanwhile tracks itself.
		return rests && !this.#tracks.has(conversationId);
	}

	/** What people wrote in `track`'s conversation before `firstKept`, the first entry kept beside the summary. */
	async #keptWords(track: Track, firstKept: EntryId, api: HookApi, context: Context): Promise<string | undefined> {
		const subagent = !(await this.#top(track, context));
		return keptWords((cursor) => api.entries({ order: "ascending" }, 200, cursor, context), firstKept, subagent);
	}

	/**
	 * Asks `track`'s conversation's summary at the tail of its last request `sent`, when the conversation is still on
	 * that model and its context still starts with the request's messages; records what it cost.
	 */
	async #summarize(
		track: Track,
		sent: Sent,
		instructions: string | undefined,
		pausing: boolean,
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
		if (pausing && track.pause !== undefined) {
			// Whatever it answered, also nothing of use.
			track.pause.spent = answer.usage.cost.total;
			this.#host.count(track.pause.at, { spent: track.pause.spent });
		}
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

	/** Ends `track`'s countdown, if armed, and forgets it once its cache entry expired. */
	#forgetAtExpiry(track: Track): void {
		clearTimeout(track.timer);
		if (track.armed) {
			track.armed = false;
			this.#host.busy(-1);
		}
		track.timer = setTimeout(
			() => this.#drop(track),
			Math.max(0, (expiryOf(track, track.refreshes) ?? 0) - Date.now()),
		);
	}

	/** Whether `track`'s conversation is top-level: no agent's subagent. */
	#top({ harness, conversationId }: Track, context: Context): Promise<boolean> {
		return topLevel({ commit: harness.commit.bind(harness), conversationId }, context);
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

/** When `track`'s request's cache entry expires after `refreshes` (`undefined`: not sent yet, or nobody knows). */
function expiryOf({ sent }: Track, refreshes: number): number | undefined {
	return sent === undefined ? undefined : cacheExpiry(sent.model, sent.retention, sent.sentAt, refreshes);
}

/** Until when `track`'s request's cache entry lives for sure, by the refreshes that were really made; 0 for none. */
async function provenExpiry(track: Track): Promise<number> {
	const { sent, refreshes, sentTokens, before } = track;
	if (sent === undefined) return 0;
	const made = refreshes === 0 ? 0 : refreshesMade(sentTokens, before, await promptsSent(track));
	return expiryOf(track, Math.min(made, refreshes)) ?? 0;
}

/**
 * Whether a summary request sent now still finds `sent`'s cache entry, which lives until `expiresAt`. By the larger of
 * both clocks' times since: the wall clock can be set back, and the process's own can stand still while the computer
 * sleeps.
 */
function warm({ sentAt, sentAtOwn }: Sent, expiresAt: number): boolean {
	const since = Math.max(Date.now() - sentAt, performance.now() - sentAtOwn);
	return sentAt + since + SEND_MARGIN_MS < expiresAt;
}

/** The prompt tokens of all of `track`'s conversation's requests to its model so far, cache warming's refreshes too. */
async function promptsSent({ harness, conversationId, spentAs }: Track): Promise<number> {
	const spent = (await harness.snapshot(UsageDoc, conversationId, BACKGROUND_CONTEXT))?.models;
	const usage = spent?.[spentAs];
	return usage === undefined ? 0 : promptOf(usage);
}

/** Whether a compaction's summary is in the conversation: one that had to wait for a run can come too late. */
async function placed(
	harness: Harness,
	conversation: Conversation,
	{ entryId, submissionId }: CompactionResult,
): Promise<boolean> {
	if (entryId !== undefined) return true;
	if (submissionId === undefined) return false;
	const entry = async () => {
		const submission = await harness.commit((tx) => tx.submission(submissionId), BACKGROUND_CONTEXT);
		return submission?.status === "queued" ? "queued" : submission?.entry;
	};
	let at = await entry();
	if (at === "queued") {
		await conversation.waitForIdle(BACKGROUND_CONTEXT);
		at = await entry();
	}
	return at !== undefined && at !== "queued";
}

/** Whether `current` starts with `sent`, message by message (the same objects, or equal ones). */
function startsWith(current: readonly Message[], sent: readonly Message[]): boolean {
	return (
		current.length >= sent.length &&
		sent.every((message, at) => current[at] === message || isDeepStrictEqual(current[at], message))
	);
}
