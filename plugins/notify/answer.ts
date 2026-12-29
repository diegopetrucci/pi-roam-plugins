// What a session's main agent answered at the end of its last run, for the notification that it finished.
import {
	CompactionEntry,
	type Ctx,
	type PiRoamPrincipal,
	type Reference,
	sessionOf,
	Workspace,
	type WorkspaceId,
} from "@earendil-works/pi-roam/v1";
import { AgentConversation, type SessionSummary } from "@earendil-works/pi-roam/v1/sessions";
import { BODY_MAX } from "./channels.ts";
import { plainExcerpt } from "./plain-text.ts";

type Entry = Parameters<typeof CompactionEntry.is>[0];

/** How many of a conversation's newest entries are read. Few follow an answer: a tool's output, a question's card. */
const NEWEST = 10;

/**
 * The words of the last answer of the run that `entries` (newest last) end with; `undefined` or blank: it has none.
 * `answeredAt`: when the session gave its newest final answer, as the run ended. A later one is a newer run's.
 */
export function answerIn(entries: readonly Entry[], answeredAt: number): string | undefined {
	for (const entry of entries.toReversed()) {
		const message = entry?.model?.[0];
		if (message?.role === "assistant") {
			const isFinal = !message.content.some(({ type }) => type === "toolCall");
			if (isFinal && message.timestamp > answeredAt) return undefined;
			// The words only, never the thinking.
			return message.content.flatMap((part) => (part.type === "text" ? [part.text] : [])).join("\n\n");
		}
		// The run's input: an answer before it is an older run's. A summary of what came before is no input.
		if (message?.role === "user" && !CompactionEntry.is(entry)) return undefined;
	}
	return undefined;
}

type Info = Awaited<ReturnType<Reference<typeof Workspace>["info"]["watch"]>>["value"];

/**
 * Follows `session` and every place it is in until `root` ends; answers whether none of them is Private at the moment of
 * the call. A place that went or can't be read now, or a move, counts as Private.
 */
export async function followPublic(session: WorkspaceId, root: Ctx<PiRoamPrincipal>): Promise<() => boolean> {
	const path: { info: Info | undefined }[] = [];
	for (let at: WorkspaceId | null = session; at !== null; ) {
		const watch = await (await root.get(Workspace, { workspace: at })).info.watch(root);
		const place: { info: Info | undefined } = { info: watch.value };
		watch.start(async (call) => {
			place.info = call.kind === "value" ? call.value : undefined;
		});
		void watch.closed.then(() => {
			place.info = undefined;
		});
		path.push(place);
		at = place.info?.parent ?? null;
	}
	// The server is present everywhere: only there it is told what is Private.
	return () =>
		path.every(
			({ info }, at) => info?.present && !info.private && info.parent === (path[at + 1]?.info?.workspace ?? null),
		);
}

/**
 * What `session` answered in the run that ended as `summary` says, as plain text, asked for as it is sent, while `root`
 * lasts: none once the session, or a place it is in, is Private. `undefined`: it answered no words.
 */
export async function lastAnswer(
	session: WorkspaceId,
	{ main, answeredAt }: SessionSummary,
	root: Ctx<PiRoamPrincipal>,
): Promise<(() => string | undefined) | undefined> {
	const conversation = await root.get(AgentConversation, { session: sessionOf(session), conversation: main });
	// Cast: the items are Durable's entries, `unknown` on the wire.
	const { items } = await conversation.entries!({ limit: NEWEST }, root);
	const answer = plainExcerpt(answerIn(items as Entry[], answeredAt) ?? "", BODY_MAX);
	if (answer === "") return undefined;
	const isPublic = await followPublic(session, root);
	return () => (isPublic() ? answer : undefined);
}
