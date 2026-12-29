// Which text of a conversation is the answer of the run that just ended, and whether its session is Private.
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { answerIn as answerSince, followPublic } from "../answer.ts";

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

describe("whether a session is Private", () => {
	type Info = { workspace: string; parent: string | null; present: true; private: boolean };

	type Call = { kind: "value"; value: Info } | { kind: "failed"; error: Error };

	/** A session in a project in Pi, on stand-ins: `hold` keeps back the project until its answer is called. */
	function places() {
		const line = (workspace: string, parent: string | null): Info => ({
			workspace,
			parent,
			present: true,
			private: false,
		});
		const infos = new Map(
			[line("session", "project"), line("project", "pi"), line("pi", null)].map((i) => [i.workspace, i]),
		);
		const tell = new Map<string, (call: Call) => void>();
		const gone = new Map<string, () => void>();
		let held = Promise.resolve();
		const root = {
			get: async (_kind: unknown, { workspace }: { workspace: string }) => {
				if (workspace === "project") await held;
				const watch = async () => ({
					value: infos.get(workspace),
					start: (told: (call: Call) => void) => tell.set(workspace, told),
					closed: new Promise<void>((resolve) => gone.set(workspace, resolve)),
				});
				return { info: { watch } };
			},
		};
		return {
			follow: () => followPublic("session" as never, root as never),
			change: (workspace: string, change: Partial<Info>) => {
				infos.set(workspace, { ...infos.get(workspace)!, ...change });
				tell.get(workspace)?.({ kind: "value", value: infos.get(workspace)! });
			},
			hold: () => {
				const { promise, resolve } = Promise.withResolvers<void>();
				held = promise;
				return resolve;
			},
			fail: (workspace: string) => tell.get(workspace)!({ kind: "failed", error: new Error("no") }),
			end: async (workspace: string) => gone.get(workspace)!(),
		};
	}

	it("is asked of every place it is in", async () => {
		assert.equal((await places().follow())(), true);
		for (const workspace of ["session", "project", "pi"]) {
			const { follow, change } = places();
			change(workspace, { private: true });
			assert.equal((await follow())(), false, workspace);
		}
	});

	for (const [what, change] of [
		["made Private", { private: true }],
		["moved", { parent: "elsewhere" }],
	] as const) {
		it(`counts the session ${what} while the places above it are still looked up`, async () => {
			const at = places();
			const goOn = at.hold();
			const following = at.follow();
			await new Promise(setImmediate);
			at.change("session", change);
			goOn();
			assert.equal((await following)(), false);
		});
	}

	it("is not taken as public while a place can't be read", async () => {
		const at = places();
		const isPublic = await at.follow();
		assert.equal(isPublic(), true);
		at.fail("project");
		assert.equal(isPublic(), false);
		at.change("project", {});
		assert.equal(isPublic(), true, "it can be read again");
	});

	it("counts what changes until the moment it is asked", async () => {
		const at = places();
		const isPublic = await at.follow();
		assert.equal(isPublic(), true);
		at.change("project", { private: true });
		assert.equal(isPublic(), false);
		at.change("project", { private: false });
		assert.equal(isPublic(), true);
		await at.end("project");
		assert.equal(isPublic(), false, "it went");
	});
});
