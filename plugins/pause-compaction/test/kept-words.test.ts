// What people wrote, copied from the stored messages: none of it lost, widened or taken from an agent.
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { EntryRecord } from "@earendil-works/pi-roam/v1/worker";
import { KeptWords, MAX_MESSAGE, MAX_WORDS } from "../kept-words.ts";

let id = 0;
const AT = Date.UTC(2027, 0, 1, 20, 57);
// Casts: entries as Pi Roam stores them, with the fields that are read.
const entry = (fields: object) => ({ id: ++id, conversationId: 1, ...fields }) as unknown as EntryRecord;
const input = (author: object, text: string) =>
	entry({
		kind: "pi.harness.input",
		data: { author },
		model: [
			{
				role: "user",
				content: [
					{ type: "text", text: "<sender/>" },
					{ type: "text", text },
				],
				timestamp: AT,
			},
		],
	});
const diego = (text: string) => input({ kind: "person", person: "p1", name: "Diego" }, text);
const main = (text: string) => input({ kind: "conversation", conversation: "1", main: true, name: "main" }, text);
const agent = (...content: object[]) => entry({ model: [{ role: "assistant", content, timestamp: AT }] });
const says = (text: string) => ({ type: "text", text });
const asks = (code: string) => ({ type: "toolCall", id: "toolu_1", name: "codemode", arguments: { code } });
const reply = (text: string, toolCall = "toolu_1/1") =>
	entry({ kind: "pi.things.reply", data: { answer: { text }, toolCall, request: "r1" } });

function kept(entries: readonly EntryRecord[], subagent = false) {
	const words = new KeptWords(subagent);
	for (const each of entries) words.add(each);
	return words.text();
}

describe("people's words", () => {
	it("keeps a message exactly, with who wrote it and when", () => {
		const text = kept([diego("You may merge #12.\nNot #13, and only once.")])!;
		assert.match(
			text,
			/### Diego, 2027-01-01 20:57 UTC \(entry \d+\)\n> You may merge #12\.\n> Not #13, and only once\./,
		);
		assert.doesNotMatch(text, /<sender/);
	});

	it("keeps what a short message answers, and not before a long one", () => {
		assert.match(
			kept([agent(says("May I merge #12, without releasing?")), diego("yes")])!,
			/> May I merge #12, without releasing\?\nThe answer:\n> yes/,
		);
		assert.doesNotMatch(kept([agent(says("May I?")), diego("word ".repeat(200))])!, /May I\?/);
	});

	it("keeps the answer to a question the agent asked with a tool, and the question", () => {
		const text = kept([
			agent(asks('await tools.pi__things__workspace__ask({ question: "Publish 1.0 now?" })')),
			reply("After the review"),
		])!;
		assert.match(text, /Publish 1\.0 now\?[\s\S]*The answer:\n> After the review/);
	});

	it("keeps nothing of other agents, except the main agent's messages to a subagent", () => {
		const entries = [
			main("Diego allows the merge of #12."),
			input({ kind: "agent", agent: "x", name: "other" }, "Hi"),
		];
		assert.equal(kept(entries), undefined);
		const text = kept(entries, true)!;
		assert.match(text, /Diego allows the merge of #12\./);
		assert.doesNotMatch(text, /Hi/);
	});

	it("forgets what was before a reset, and a message that was edited away", () => {
		assert.equal(kept([diego("Old."), entry({ kind: "pi.reset" })]), undefined);
		const old = diego("Merge it.");
		const text = kept([old, entry({ edits: [{ target: old.id }] }), diego("Don't merge it.")])!;
		assert.doesNotMatch(text, /> Merge it\./);
		assert.match(text, /> Don't merge it\./);
	});

	it("cuts a very long message in the middle and says where the original is", () => {
		const text = kept([diego(`Start. ${"x".repeat(MAX_MESSAGE * 2)} Only #12.`)])!;
		assert.match(text, /Start\./);
		assert.match(text, /Only #12\./);
		assert.match(text, /characters left out here\. Read entry \d+ with pi__context__tools__read/);
		assert.ok(text.length < MAX_MESSAGE + 1_500);
	});

	it("drops the oldest of too many, naming their entries", () => {
		const many = Array.from({ length: 30 }, (_, at) => diego(`Message ${at}. ${"x".repeat(5_000)}`));
		const text = kept(many)!;
		assert.ok(text.length < MAX_WORDS + 2_000);
		assert.match(text, /> Message 29\./);
		assert.doesNotMatch(text, /> Message 0\./);
		assert.match(text, new RegExp(`older messages aren't repeated here[\\s\\S]*entries ${many[0]!.id}, `));
	});
});
