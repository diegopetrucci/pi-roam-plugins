import assert from "node:assert/strict";
import { it } from "node:test";
import { cappedAt } from "../compaction.ts";

it("leaves the whole limit to the conversation, on the models that go further only", () => {
	// Pi itself compacts the second at 399,616 tokens: it keeps 16,384 free.
	assert.deepEqual(cappedAt(400_000, { "a/huge": 1_000_000, "a/near": 416_000, "b/small": 200_000 }), {
		compaction: { modelOverrides: { "a/huge": { reserveTokens: 600_000, backgroundTokens: 16_384 } } },
	});
	assert.deepEqual(cappedAt(400_000, { "b/small": 200_000 }), {});
});
