// Whether a conversation rests: nothing in it runs or waits in line, no subagent of its own works, and none of its
// questions to people is open. Only then is it compacted in a pause.

import type { Context } from "@earendil-works/pi-roam/v1";
import { conversationId, conversationKey } from "@earendil-works/pi-roam/v1/harness";
import { type ConversationId, type Harness, InboxDoc, LiveDoc } from "@earendil-works/pi-roam/v1/worker";
import type { SessionSettings } from "@earendil-works/pi-roam/v1/worker/harness";

export async function atRest(
	harness: Harness,
	conversation: ConversationId,
	settings: SessionSettings | undefined | null,
	context: Context,
): Promise<boolean> {
	if (!settings?.known || settings.ended) return false;
	const own = settings.conversations.get(conversationKey(conversation));
	if (own?.archived || (await working(harness, conversation, context))) return false;
	for (const [key, { name, archived }] of settings.conversations) {
		if (name === undefined || archived) continue;
		const subagent = conversationId(key);
		if (!(await working(harness, subagent, context))) continue;
		const record = await harness.commit((tx) => tx.conversation(subagent), context);
		if (record?.owner?.conversationId === conversation) return false;
	}
	return !(await openQuestion(harness, conversation, context));
}

/** Whether a run or a compaction of `conversation` is under way, or an input waits for one. */
async function working(harness: Harness, conversation: ConversationId, context: Context): Promise<boolean> {
	const live = await harness.snapshot(LiveDoc, conversation, context);
	if (live?.run !== undefined || live?.compactions !== undefined) return true;
	return ((await harness.snapshot(InboxDoc, conversation, context))?.items.length ?? 0) > 0;
}

/** Whether a question raised in `conversation`'s context has no answer yet. */
async function openQuestion(harness: Harness, conversation: ConversationId, context: Context): Promise<boolean> {
	const view = await (await harness.conversation(conversation, context))?.context(context);
	const open = new Set<unknown>();
	for (const { kind, data } of view?.entries ?? []) {
		// Trust boundary: the sessions plugin's entries, whose shape it doesn't export.
		const request = (data as { readonly request?: unknown } | undefined)?.request;
		if (kind === "pi.things.request") open.add(request);
		else if (kind === "pi.things.reply" || kind === "pi.things.request-status") open.delete(request);
	}
	return open.size > 0;
}
