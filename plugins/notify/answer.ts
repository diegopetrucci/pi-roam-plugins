// What a session's main agent answered at the end of its last run, for the notification that it finished.
import {
	CompactionEntry,
	type Ctx,
	callerKeyOf,
	type PiRoamPrincipal,
	sessionOf,
	until,
	Workspace,
	type WorkspaceId,
} from "@earendil-works/pi-roam/v1";
import type { ConversationKey } from "@earendil-works/pi-roam/v1/harness";
import { OwnerAccess, RolePersons } from "@earendil-works/pi-roam/v1/server";
import { AgentConversation } from "@earendil-works/pi-roam/v1/sessions";
import { BODY_MAX } from "./channels.ts";
import { plainExcerpt } from "./plain-text.ts";

type Entry = Parameters<typeof CompactionEntry.is>[0];

/** How many of a conversation's newest entries are read. Few follow an answer: a tool's output, a question's card. */
const NEWEST = 10;

/** The words of the last answer of the run that `entries` (newest last) end with; `undefined` or blank: it has none. */
export function answerIn(entries: readonly Entry[]): string | undefined {
	for (const entry of entries.toReversed()) {
		const message = entry?.model?.[0];
		// The words only, never the thinking.
		if (message?.role === "assistant") {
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

/**
 * Whether `session` is in a Private place that someone has a role in who isn't an owner of this Pi: it may be their own.
 * The nearest Private place counts, as it is what keeps others out.
 */
async function isOthersPrivate(session: WorkspaceId, root: Ctx<PiRoamPrincipal>): Promise<boolean> {
	for (let at: WorkspaceId | null = session; at !== null; ) {
		const info: Awaited<ReturnType<typeof infoOf>> = await infoOf(at, root);
		// The server is present everywhere.
		if (!info.present) return true;
		if (info.private) {
			const { persons } = await root.get(RolePersons, { workspace: at });
			for (const person of await until(persons, () => true, root)) {
				const { owner } = await root.get(OwnerAccess, { callerKey: callerKeyOf({ kind: "person", person }) });
				if (!(await until(owner, () => true, root))) return true;
			}
			return false;
		}
		at = info.parent;
	}
	return false;
}

/** What `session`'s main conversation `main` answered last, as plain text; none: no words, or not to be shown. */
export async function lastAnswer(
	session: WorkspaceId,
	main: ConversationKey,
	root: Ctx<PiRoamPrincipal>,
): Promise<string | undefined> {
	if (await isOthersPrivate(session, root)) return undefined;
	const conversation = await root.get(AgentConversation, { session: sessionOf(session), conversation: main });
	// Cast: the items are Durable's entries, `unknown` on the wire.
	const { items } = await conversation.entries!({ limit: NEWEST }, root);
	return plainExcerpt(answerIn(items as Entry[]) ?? "", BODY_MAX) || undefined;
}
