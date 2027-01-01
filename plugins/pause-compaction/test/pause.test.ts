import assert from "node:assert/strict";
import { it } from "node:test";
import { lastText, SUMMARY_REQUEST, textOf } from "./claude-api.ts";
import { eventually, realSession } from "./real-session.ts";

/** Enough words that something is older than the recent messages Pi keeps. */
const LONG = "The quick brown fox jumps over the lazy dog. ".repeat(2_500);

it("compacts a long conversation in a pause, from the cache, and says what it saved", async () => {
	const s = await realSession({
		answer: (body) =>
			lastText(body).includes(SUMMARY_REQUEST)
				? { text: "## Goal\nShip it.", usage: { read: 300_000, output: 5_000 } }
				: { text: "Noted.", usage: { read: 1_000, write: 299_000 } },
	});
	try {
		await s.send("You may merge #12, and only that one.");
		await eventually("the first answer", () => s.api.requests.length === 1);
		await s.send(LONG);
		await eventually("the second answer", () => s.api.requests.length === 2);
		const summary = await eventually("the summary request", () => s.api.requests[2]);
		assert.match(lastText(summary), new RegExp(SUMMARY_REQUEST));
		// The cached request, and what came after it.
		const before = s.api.requests[1]!;
		assert.deepEqual(summary.messages.slice(0, before.messages.length), before.messages);
		assert.deepEqual([summary.system, summary.tools], [before.system, before.tools]);
		const tally = await eventually("the tally", async () => {
			const now = await s.tally();
			return now.compactions === 1 && now;
		});
		assert.equal(tally.tokens, 300_020);
		assert.equal(tally.spent.toFixed(3), (0.3 * 0.2 + 0.005 * 20 + 0.00001 * 4).toFixed(3));
		console.log(JSON.stringify(await s.entries()).slice(0, 3000));
		await s.send("Go on.");
		const next = await eventually("the next request", () => s.api.requests[3]);
		const text = next.messages.map(({ content }) => textOf(content)).join("\n");
		console.log(text.slice(0, 3000));
		assert.match(text, /Ship it\./);
		assert.match(text, /> You may merge #12, and only that one\./);
		assert.ok(text.length < LONG.length * 1.5);
		const went = await eventually("the saving", async () => {
			const now = await s.tally();
			return now.wentOn === 1 && now;
		});
		console.log(went);
	} finally {
		await s.close();
	}
});
