// What a session's main agent answered at the end of its last run, for the notification that it finished.
import {
	CompactionEntry,
	type Ctx,
	type PiRoamPrincipal,
	sessionOf,
	until,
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

async function infoOf(workspace: WorkspaceId, root: Ctx<PiRoamPrincipal>) {
	return until((await root.get(Workspace, { workspace })).info, () => true, root);
}

/** Whether `session` or a place it is in is Private now. */
async function isPrivate(session: WorkspaceId, root: Ctx<PiRoamPrincipal>): Promise<boolean> {
	for (let at: WorkspaceId | null = session; at !== null; ) {
		const info: Awaited<ReturnType<typeof infoOf>> = await infoOf(at, root);
		// The server is present everywhere: only there it is told.
		if (!info.present || info.private) return true;
		at = info.parent;
	}
	return false;
}

/**
 * What `session` answered in the run that ended as `summary` says, as plain text; none: no words, or it is Private.
 * Whether it is Private is read last, so that a change while the answer was read counts.
 */
export async function lastAnswer(
	session: WorkspaceId,
	{ main, answeredAt }: SessionSummary,
	root: Ctx<PiRoamPrincipal>,
): Promise<string | undefined> {
	const conversation = await root.get(AgentConversation, { session: sessionOf(session), conversation: main });
	// Cast: the items are Durable's entries, `unknown` on the wire.
	const { items } = await conversation.entries!({ limit: NEWEST }, root);
	const answer = plainExcerpt(answerIn(items as Entry[], answeredAt) ?? "", BODY_MAX);
	return answer === "" || (await isPrivate(session, root)) ? undefined : answer;
}
