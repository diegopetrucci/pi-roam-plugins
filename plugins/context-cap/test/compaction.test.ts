import assert from "node:assert/strict";
import { it } from "node:test";
import { cappedAt } from "../compaction.ts";

it("sets a threshold for the models with a larger window only", () => {
	assert.deepEqual(cappedAt(350_000, { "a/huge": 1_000_000, "a/same": 350_000, "b/small": 200_000 }), {
		// 350,000 less the 16,384 Pi keeps free of any window.
		compaction: { modelOverrides: { "a/huge": { reserveTokens: 1_000_000 - 333_616 } } },
	});
	assert.deepEqual(cappedAt(350_000, { "b/small": 200_000 }), {});
});
