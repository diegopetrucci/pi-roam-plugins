// What a compaction in a pause came to: a line for people in the conversation, and the tally in the settings. The
// saving is known only once the conversation goes on, often hours and a worker later, so what it is counted from is
// stored with the conversation.

import type { Context } from "@earendil-works/pi-roam/v1";
import {
	type Api,
	type AssistantMessage,
	type ConversationId,
	defineDoc,
	type Harness,
	type Model,
} from "@earendil-works/pi-roam/v1/worker";
import type { PauseResult } from "./cache-aware-compaction.ts";
import { type Compacted, CompactedEntry, type Counted } from "./contract.ts";
import { evaluateCompaction, promptCost } from "./economics.ts";
import { pausePlugin } from "./plugin.ts";

type Pause = {
	/** Set from the first compaction in a pause on. */
	compacted?: boolean;
	/** The last one, until the conversation goes on. */
	last?: { readonly tokens: number; readonly model: string; readonly expiresAt: number };
};

const PauseDoc = defineDoc<Pause>({
	kind: pausePlugin.id("pause"),
	version: 1,
	scope: "conversation",
	history: "latest",
	fork: "initial",
	initial: () => ({}),
	checkpointWhen: () => true,
});

const nameOf = ({ provider, id }: Model<Api>) => `${provider}/${id}`;

/** Tells people in the conversation, remembers what the saving is counted from, and answers what to count now. */
export async function compacted(
	{ harness, conversationId, model, promptTokens, spent, expiresAt }: PauseResult,
	context: Context,
): Promise<Counted> {
	const { priced, missCost, keptCost } = evaluateCompaction(model, promptTokens);
	const data: Compacted = { tokens: promptTokens, ...(priced ? { spent, saves: missCost - keptCost } : {}) };
	await harness.commit(async (tx) => {
		const pause = await tx.doc(PauseDoc, conversationId);
		pause.compacted = true;
		pause.last = { tokens: promptTokens, model: nameOf(model), expiresAt };
	}, context);
	const conversation = await harness.conversation(conversationId, context);
	// Nothing the model sees: placed at once, also when the conversation went on meanwhile.
	await conversation?.submit({ type: "write", entry: { kind: CompactedEntry.kind, data } }, context);
	return { compactions: 1, tokens: promptTokens, spent };
}

/** What to count when a conversation got an answer: the first after a compaction in a pause says what that saved. */
export async function wentOn(
	harness: Harness,
	conversationId: ConversationId,
	model: Model<Api>,
	{ usage }: AssistantMessage,
	context: Context,
): Promise<Counted | undefined> {
	if ((await harness.snapshot(PauseDoc, conversationId, context))?.last === undefined) return undefined;
	const last = await harness.commit(async (tx) => {
		const pause = await tx.doc(PauseDoc, conversationId);
		const { last } = pause;
		if (last === undefined) return undefined;
		delete pause.last;
		return { ...last };
	}, context);
	if (last === undefined) return undefined;
	const stillCached = Date.now() < last.expiresAt && last.model === nameOf(model);
	const without = promptCost(model, last.tokens, stillCached);
	const { input, cacheRead, cacheWrite } = usage.cost;
	return { wentOn: 1, saved: without - (input + cacheRead + cacheWrite) };
}

/** Whether `conversationId` was ever compacted in a pause. */
export async function wasCompacted(
	harness: Harness,
	conversationId: ConversationId,
	context: Context,
): Promise<boolean> {
	return (await harness.snapshot(PauseDoc, conversationId, context))?.compacted === true;
}
