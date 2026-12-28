// Which text of a conversation is the answer of the run that just ended.
import assert from "node:assert/strict";
import { it } from "node:test";
import { answerIn as answerSince } from "../answer.ts";

type Entries = Parameters<typeof answerSince>[0];

/** The answer in `entries`, each written at its place in the list, as they all were there when the run ended. */
const answerIn = (entries: Entries) => answerSince(entries, entries.length);

const KINDS = {
	user: "pi.user",
	assistant: "pi.assistant",
	toolResult: "pi.tool-result",
	compaction: "pi.compaction",
};
const text = (words: string) => ({ type: "text", text: words });
const thinking = { type: "thinking", thinking: "Hm." };
const call = { type: "toolCall", id: "1", name: "bash", arguments: {} };

/** Entries of what each says; `null`: one the model never reads, such as a question's card. */
const entries = (...said: (readonly [kind: keyof typeof KINDS, ...content: object[]] | null)[]) =>
	said.map((each, at) => {
		if (each === null) return { kind: "pi.things.request", data: {} };
		const [kind, ...content] = each;
		return { kind: KINDS[kind], model: [{ role: kind === "compaction" ? "user" : kind, content, timestamp: at }] };
	}) as unknown as Entries;

it("is the newest one's words, never its thinking", () => {
	const said = entries(
		["assistant", text("Old.")],
		["user", text("Go.")],
		["assistant", thinking, text("Watered."), text("Twice.")],
	);
	assert.equal(answerIn(said), "Watered.\n\nTwice.");
});

it("is found before what isn't part of the run", () => {
	const said = entries(
		["user", text("Go.")],
		["assistant", text("Which one?")],
		null,
		["compaction", text("So far…")],
		null,
	);
	assert.equal(answerIn(said), "Which one?");
});

it("is never an older run's", () => {
	const old = ["assistant", text("Old.")] as const;
	const go = ["user", text("Go.")] as const;
	assert.equal(answerIn(entries(old, go)), undefined);
	assert.equal(answerIn(entries(old, go, ["assistant", thinking])), "");
	assert.equal(answerIn(entries(old, go, ["assistant", call], ["toolResult", text("Output.")])), "");
	assert.equal(answerIn([]), undefined);
});

it("is what it said with the tool that ended the run, never the tool's output", () => {
	const asks = entries(
		["user", text("Go.")],
		["assistant", text("I need to ask."), call],
		["toolResult", text("Asked.")],
	);
	assert.equal(answerIn(asks), "I need to ask.");
});

it("is never a newer run's", () => {
	const both = entries(
		["user", text("Go.")],
		["assistant", text("First.")],
		["user", text("Go on.")],
		["assistant", text("Second.")],
	);
	assert.equal(answerSince(both, 1), undefined);
	assert.equal(answerSince(both, 3), "Second.");
});
