// When a compaction pays off: the threshold falls out of each model's prices, and is below the size people set.
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { compactionThreshold, evaluateCompaction, promptCost } from "../economics.ts";
import { FREE, GEMINI, GPT, OPUS, SONNET } from "./support.ts";

describe("compaction economics", () => {
	it("pays from 130,000 tokens with Claude Opus and Sonnet, and from 177,000 with Gemini and GPT", () => {
		assert.deepEqual([OPUS, SONNET, GEMINI, GPT].map(compactionThreshold), [130_000, 130_000, 177_000, 177_000]);
	});

	it("goes by the size alone for a model without prices", () => {
		const { priced, worth } = evaluateCompaction(FREE, 200_000);
		assert.deepEqual([priced, worth], [false, true]);
	});

	it("weighs the saving against the summary request read from the cache", () => {
		const { compactCost, missCost, keptCost, expectedSavings, worth } = evaluateCompaction(OPUS, 500_000);
		// 500K cache read at $0.50/M and 8K output at $25/M.
		assert.equal(compactCost.toFixed(2), "0.45");
		// 500K cache write at $6.25/M, against 45K after the compaction.
		assert.equal(missCost.toFixed(4), "3.1250");
		assert.equal(keptCost.toFixed(4), "0.2813");
		assert.equal(expectedSavings.toFixed(4), (0.5 * (3.125 - 0.28125) - 0.45).toFixed(4));
		assert.equal(worth, true);
	});

	it("prices a prompt read from the cache and one written anew", () => {
		assert.equal(promptCost(OPUS, 200_000, true).toFixed(2), "0.10");
		assert.equal(promptCost(OPUS, 200_000, false).toFixed(2), "1.25");
	});
});
