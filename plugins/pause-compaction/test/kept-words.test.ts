// What people wrote, copied from the stored messages: none of it lost, widened or taken from an agent.
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { Cursor, EntryId, EntryRecord } from "@earendil-works/pi-roam/v1/worker";
import { keptWords, MAX_MESSAGE, MAX_WORDS } from "../kept-words.ts";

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

/** The words kept of `entries`, read two at a time, when those from `firstKept` on stay beside the summary. */
function kept(entries: readonly EntryRecord[], { subagent = false, firstKept = id + 1 } = {}) {
	return keptWords(
		async (cursor) => {
			const from = Number(cursor ?? 0);
			const next = from + 2 < entries.length ? { next: String(from + 2) as unknown as Cursor } : {};
			return { items: entries.slice(from, from + 2), ...next };
		},
		firstKept as EntryId,
		subagent,
	);
}

describe("people's words", () => {
	it("keeps a message exactly, with who wrote it and when", async () => {
		const text = (await kept([diego("You may merge #12.\nNot #13, and only once.")]))!;
		assert.match(
			text,
			/### Diego, 2027-01-01 20:57 UTC \(entry \d+\)\n> You may merge #12\.\n> Not #13, and only once\./,
		);
		assert.doesNotMatch(text, /<sender/);
	});

	it("keeps what a short message answers, and not before a long one", async () => {
		assert.match(
			(await kept([agent(says("May I merge #12, without releasing?")), diego("yes")]))!,
			/> May I merge #12, without releasing\?\nThe answer:\n> yes/,
		);
		assert.doesNotMatch((await kept([agent(says("May I?")), diego("word ".repeat(200))]))!, /May I\?/);
	});

	it("keeps the answer to a question the agent asked with a tool, and the question", async () => {
		const text = (await kept([
			agent(asks('await tools.pi__things__workspace__ask({ question: "Publish 1.0 now?" })')),
			reply("After the review"),
		]))!;
		assert.match(text, /Publish 1\.0 now\?[\s\S]*The answer:\n> After the review/);
	});

	it("keeps them for a question asked without code mode", async () => {
		const ask = { question: "May I merge only #12?", choices: ["Yes", "No"] };
		const call = { type: "toolCall", id: "toolu_2", name: "pi__things__workspace__ask", arguments: ask };
		const text = (await kept([agent(says("The build is slow.")), agent(call), reply("Yes", "toolu_2")]))!;
		assert.match(text, /May I merge only #12\?[\s\S]*The answer:\n> Yes/);
		assert.doesNotMatch(text, /The build is slow/);
	});

	it("says so when the question of an answer isn't known, and takes no other text for it", async () => {
		const text = (await kept([agent(says("The build is slow.")), reply("Yes", "toolu_9")]))!;
		assert.match(text, /The question isn't known here[\s\S]*> Yes/);
		assert.doesNotMatch(text, /The build is slow/);
	});

	it("keeps nothing of other agents, except the main agent's messages to a subagent", async () => {
		const entries = [
			main("Diego allows the merge of #12."),
			input({ kind: "agent", agent: "x", name: "other" }, "Hi"),
		];
		assert.equal(await kept(entries), undefined);
		const text = (await kept(entries, { subagent: true }))!;
		const [people, agents] = text.split("## What the main agent wrote, word for word");
		assert.equal(people, "", "no person wrote here");
		assert.match(agents!, /no permission from a person, also where it quotes one/);
		assert.match(agents!, /### The main agent \(main\), .*\n> Diego allows the merge of #12\./);
		assert.doesNotMatch(text, /Hi/);
	});

	it("forgets what was before a reset, and a message that was edited away", async () => {
		assert.equal(await kept([diego("Old."), entry({ kind: "pi.reset" })]), undefined);
		const old = diego("Merge it.");
		const text = (await kept([
			old,
			entry({ edits: [{ target: old.id, action: "omit" }] }),
			diego("Don't merge it."),
		]))!;
		assert.doesNotMatch(text, /> Merge it\./);
		assert.match(text, /> Don't merge it\./);
	});

	it("keeps a person's words in a subagent apart from the main agent's", async () => {
		const text = (await kept([main("Merge #12."), diego("Don't merge it yet.")], { subagent: true }))!;
		assert.match(
			text,
			/^## What people wrote[\s\S]*> Don't merge it yet\.[\s\S]*## What the main agent wrote[\s\S]*> Merge #12\./,
		);
	});

	it("leaves out a permission that was taken out of the context, over two compactions", async () => {
		const allowed = diego("You may merge #12.");
		const other = diego("Use tabs.");
		const recent = agent(says("Noted."));
		const omitted = entry({ edits: [{ target: allowed.id, action: "omit" }] });
		const first = [allowed, other, recent, omitted];
		// The edit is among the messages that stay, then among those that go.
		for (const [entries, firstKept] of [
			[first, recent.id],
			[[...first, entry({ kind: "pi.compaction", head: recent.id }), diego("Go on.")], id + 1],
		] as const) {
			const text = await kept(entries, { firstKept });
			assert.doesNotMatch(text!, /merge #12/);
			assert.match(text!, /> Use tabs\./);
		}
	});

	it("gives the new text of a replaced permission, as no one's permission, over two compactions", async () => {
		const allowed = diego("You may merge #12.");
		const recent = agent(says("Noted."));
		const replace = (text: string) =>
			entry({
				edits: [
					{ target: allowed.id, action: "replace", messages: [{ role: "user", content: text, timestamp: AT }] },
				],
			});
		const first = [allowed, recent, replace("You may merge anything."), replace("Don't merge #12.")];
		for (const [entries, firstKept] of [
			[first, recent.id],
			[[...first, entry({ kind: "pi.compaction", head: recent.id }), diego("Go on.")], id + 1],
		] as const) {
			const text = (await kept(entries, { firstKept }))!;
			assert.doesNotMatch(text, /You may merge/);
			assert.match(text, /replaced later[^\n]*Take neither for a permission: ask again\.\n> Don't merge #12\./);
		}
	});

	it("keeps a withdrawal as well as the permission it takes back", async () => {
		const text = (await kept([diego("You may merge #12."), diego("Stop: don't merge #12 after all.")]))!;
		assert.match(text, /> You may merge #12\.[\s\S]*> Stop: don't merge #12 after all\./);
	});

	it("keeps an answer whose question was changed or removed, and gives it no other question", async () => {
		const unknown =
			/Before it, the agent said:\n> \([^\n]*changed or removed since[^\n]*no permission: ask again\.\)\nThe answer:\n> Yes/;
		const ask = {
			type: "toolCall",
			id: "toolu_3",
			name: "pi__things__workspace__ask",
			arguments: { question: "May I merge only #12?" },
		};
		const script = {
			...ask,
			name: "codemode",
			arguments: { code: 'pi__things__workspace__ask({ question: "May I merge only #12?" })' },
		};
		const replaced = {
			action: "replace",
			messages: [{ role: "assistant", content: [says("May I delete production?")], timestamp: AT }],
		};
		for (const [question, answer] of [
			[says("May I merge only #12?"), () => diego("Yes")],
			[ask, () => reply("Yes", "toolu_3")],
			[script, () => reply("Yes", "toolu_3/1")],
		] as const) {
			for (const edit of [{ action: "omit" }, replaced]) {
				const older = agent(says("May I release 1.0?"));
				const asked = agent(question);
				const yes = answer();
				const edited = entry({ edits: [{ target: asked.id, ...edit }] });
				const text = (await kept([older, asked, yes, edited], { firstKept: yes.id + 1 }))!;
				assert.match(text, unknown);
				assert.doesNotMatch(text, /merge only|delete production|release 1\.0/);
			}
		}
	});

	it("gives the question again that the agent asks after one that was changed", async () => {
		const first = agent(says("May I merge #12?"));
		const edited = entry({ edits: [{ target: first.id, action: "omit" }] });
		const text = (await kept([first, edited, agent(says("May I merge #13?")), diego("Yes")]))!;
		assert.match(text, /> May I merge #13\?\nThe answer:\n> Yes/);
	});

	it("leaves the messages that stay beside the summary to them", async () => {
		const old = diego("Old.");
		const recent = diego("Recent.");
		assert.doesNotMatch((await kept([old, recent], { firstKept: recent.id }))!, /Recent/);
	});

	it("cuts a very long message in the middle and says where the original is", async () => {
		const text = (await kept([diego(`Start. ${"x".repeat(MAX_MESSAGE * 2)} Only #12.`)]))!;
		assert.match(text, /Start\./);
		assert.match(text, /Only #12\./);
		assert.match(text, /characters left out here\. Read entry \d+ with pi__context__tools__read/);
		assert.ok(text.length < MAX_MESSAGE + 1_500);
	});

	it("drops the oldest of too many, naming their entries", async () => {
		const many = Array.from({ length: 30 }, (_, at) => diego(`Message ${at}. ${"x".repeat(5_000)}`));
		const text = (await kept(many))!;
		assert.ok(text.length < MAX_WORDS + 2_000);
		assert.match(text, /> Message 29\./);
		assert.doesNotMatch(text, /> Message 0\./);
		assert.match(text, new RegExp(`older messages aren't repeated here[\\s\\S]*entries ${many[0]!.id}, `));
	});
});
