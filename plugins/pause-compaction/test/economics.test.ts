// When a compaction pays off: the threshold falls out of each model's prices.
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { compactionThreshold, evaluateCompaction, MINIMUM_EXPECTED_SAVINGS } from "../economics.ts";
import { FREE, GEMINI, GPT, OPUS, SONNET } from "./support.ts";

describe("compaction economics", () => {
	it("puts the threshold of Claude Opus and Sonnet a few hundred thousand tokens in", () => {
		assert.equal(compactionThreshold(OPUS), 312_000);
		assert.equal(compactionThreshold(SONNET), 439_000);
	});

	it("counts the long-context tier: Gemini 3.1 Pro pays above 200K", () => {
		assert.equal(compactionThreshold(GEMINI), 427_000);
		// Below the tier the same size would not pay.
		assert.equal(evaluateCompaction(GEMINI, 199_000).worth, false);
	});

	it("never compacts within GPT-5.5's 272K window, nor a model without prices", () => {
		assert.equal(compactionThreshold(GPT), undefined);
		assert.equal(compactionThreshold(FREE), undefined);
	});

	it("weighs the saving against the summary request read from the cache", () => {
		const { compactCost, missCost, keptCost, expectedSavings, worth } = evaluateCompaction(OPUS, 500_000);
		// 500K cache read at $0.50/M and 8K output at $25/M.
		assert.equal(compactCost.toFixed(2), "0.45");
		// 500K cache write at $6.25/M, against 38K after the compaction.
		assert.equal(missCost.toFixed(4), "3.1250");
		assert.equal(keptCost.toFixed(4), "0.2375");
		assert.equal(expectedSavings.toFixed(4), (0.5 * (3.125 - 0.2375) - 0.45).toFixed(4));
		assert.ok(expectedSavings >= MINIMUM_EXPECTED_SAVINGS);
		assert.equal(worth, true);
	});
});
