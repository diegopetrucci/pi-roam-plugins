// Whether compacting a conversation pays off, from its model's prices (pi-ai's catalog, its tiers included).
//
// The decision is made when an idle conversation's prompt cache is about to expire. Left alone, the conversation's next
// request (if it ever comes) writes its whole prompt to the cache again. Compacted from the warm cache, the summary
// request reads the prompt from the cache and writes a summary, and the next request writes only the summary and the
// recent messages kept beside it. The compaction is paid now, the saving only if the conversation goes on:
//
//   expectedSavings = CONTINUATION_PROBABILITY * (miss(prompt) - miss(kept)) - (cacheRead(prompt) + output(summary))
//
// This fork asks only that something is saved at all. The detail a summary loses is weighed by the size people set
// (`Settings.tokens`), where the original asks for $0.50 more. Left out of the sum: every later request is cheaper too.

import { type Api, calculateCost, type Model, type Usage } from "@earendil-works/pi-roam/v1/worker";

/** Chance that an idle conversation is ever continued: the miss a compaction saves is paid only then. */
export const CONTINUATION_PROBABILITY = 0.5;

/** Output tokens a summary takes, its thinking included. */
export const SUMMARY_TOKENS = 8_000;

/**
 * Prompt tokens a compacted conversation keeps beside its summary: the recent messages (20,000), the prompt's fixed part
 * and people's own words (`kept-words.ts`). A rough guess, good enough to decide by but not to show people: Pi keeps
 * whole messages and counts four characters a token, so one long log full of numbers stayed with 62,000 tokens.
 */
export const KEPT_TOKENS = 37_000;

/** What a compaction of a conversation of `promptTokens` costs and saves, in dollars. */
export type CompactionEconomics = {
	/** The summary request from the warm cache: a cache read of the prompt and the summary's output. */
	readonly compactCost: number;
	/** The next request's cache write without a compaction. */
	readonly missCost: number;
	/** The next request's cache write after a compaction: the summary and the kept messages. */
	readonly keptCost: number;
	/** `CONTINUATION_PROBABILITY * (missCost - keptCost) - compactCost`. */
	readonly expectedSavings: number;
	/** Whether the model has prices: without them only the size counts. */
	readonly priced: boolean;
	/** Whether something is saved; true when the model has no prices. */
	readonly worth: boolean;
};

/** Prices a compaction of a conversation whose prompt is `promptTokens` with `model` (see the file's head). */
export function evaluateCompaction(model: Model<Api>, promptTokens: number): CompactionEconomics {
	const compactCost = price(model, { cacheRead: promptTokens, output: SUMMARY_TOKENS });
	const missCost = price(model, written(model, promptTokens));
	const keptCost = price(model, written(model, Math.min(promptTokens, KEPT_TOKENS + SUMMARY_TOKENS)));
	const expectedSavings = CONTINUATION_PROBABILITY * (missCost - keptCost) - compactCost;
	const priced = missCost > 0;
	return {
		compactCost,
		missCost,
		keptCost,
		expectedSavings,
		priced,
		worth: !priced || expectedSavings > 0,
	};
}

/** What a request reading or writing (a miss) a prompt of `promptTokens` costs with `model`, in dollars. */
export function promptCost(model: Model<Api>, promptTokens: number, cached: boolean): number {
	return price(model, cached ? { cacheRead: promptTokens } : written(model, promptTokens));
}

/**
 * The smallest prompt, to a thousand tokens, from which a compaction pays off with `model` within its context window;
 * `undefined` when none does. For reading the policy; the decision itself is `evaluateCompaction`.
 */
export function compactionThreshold(model: Model<Api>): number | undefined {
	for (let tokens = THRESHOLD_STEP; tokens <= model.contextWindow; tokens += THRESHOLD_STEP) {
		if (evaluateCompaction(model, tokens).worth) return tokens;
	}
	return undefined;
}

const THRESHOLD_STEP = 1_000;

/** A prompt of `tokens` as the next request after a miss writes it: as cache writes, or as input where caching is free. */
function written(model: Model<Api>, tokens: number): Partial<Usage> {
	return model.cost.cacheWrite > 0 ? { cacheWrite: tokens } : { input: tokens };
}

/** `tokens`' price with `model`, by the tier their input reaches. */
function price(
	model: Model<Api>,
	tokens: Partial<Pick<Usage, "input" | "output" | "cacheRead" | "cacheWrite">>,
): number {
	const usage: Usage = {
		input: 0,
		output: 0,
		cacheRead: 0,
		cacheWrite: 0,
		totalTokens: 0,
		cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, total: 0 },
		...tokens,
	};
	return calculateCost(model, usage).total;
}
