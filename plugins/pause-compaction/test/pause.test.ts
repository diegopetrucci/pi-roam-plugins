// Compactions in a pause in real sessions: the requests Claude would get, what the agent reads afterwards, and when
// nothing is compacted. The fake Claude's cache lives 63 seconds, so a countdown is due 3 seconds after a request.
import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { type Answer, type Body, lastText, SUMMARY_REQUEST, textOf } from "./claude-api.ts";
import { eventually, type Options, type RealSession, realSession } from "./real-session.ts";

/** More words than the 20,000 tokens Pi keeps beside a summary. */
const LONG = "The quick brown fox jumps over the lazy dog. ".repeat(2_500);
/** Longer than a countdown takes. */
const PAUSE = 5_000;
const LARGE = { read: 300_000, output: 100 };
const SUMMARY = "## Goal\nShip it.";

const folder = (path: string) => fileURLToPath(new URL(path, import.meta.url));
const MEDDLER = folder("../../../test/fake-meddler");

const isSummary = (body: Body) => lastText(body).includes(SUMMARY_REQUEST);
const all = ({ messages }: Body) => messages.map(({ content }) => textOf(content)).join("\n");
const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
const call = (code: string): Answer => ({ call: { tool: "codemode", args: { code } }, usage: LARGE });

let s: RealSession | undefined;
afterEach(async () => {
	await s?.close();
	s = undefined;
});

/** A session whose Claude answers `answer`, or a summary when asked for one; `said` counts what was no summary. */
async function session({ answer, ...options }: Partial<Options> = {}) {
	s = await realSession({
		answer: (body, requests) =>
			isSummary(body)
				? { text: SUMMARY, usage: { read: 300_000, output: 5_000 } }
				: (answer?.(body, requests) ?? { text: "Noted.", usage: LARGE }),
		...options,
	});
	const open = s;
	return {
		...open,
		summaries: () => open.api.requests.filter(isSummary),
		/** Sends `text` and waits until its request came. */
		say: async (text: string) => {
			const before = open.api.requests.length;
			await open.send(text);
			return eventually(`the request for ${text.slice(0, 40)}`, () =>
				open.api.requests.slice(before).find((body) => !isSummary(body)),
			);
		},
		paused: (times: number) =>
			eventually(`compaction ${times}`, async () => {
				const tally = await open.tally();
				return tally.compactions === times && tally;
			}),
	};
}

describe("a long conversation that pauses", () => {
	it("is compacted from the cache, and says what that saved", async () => {
		const { say, api, paused, entries, tally } = await session({
			answer: (body) => ({ text: "Noted.", usage: all(body).includes(SUMMARY) ? { write: 30_000 } : LARGE }),
		});
		await say("Ship it, please.");
		const last = await say(LONG);
		const made = await paused(1);
		const summary = api.requests.find(isSummary)!;
		// The request the provider has in its cache, unchanged, and what came after it.
		assert.deepEqual(summary.messages.slice(0, last.messages.length), last.messages);
		assert.deepEqual([summary.system, summary.tools], [last.system, last.tools]);
		assert.equal(made.tokens, 300_110);
		// 300,000 tokens read at $0.20, 5,000 written at $20 and the 10 of the question at $4, per million.
		assert.equal(made.spent.toFixed(4), "0.1600");

		const line = await eventually("the line", async () =>
			(await entries()).find(({ kind }) => kind === "pause-compaction.compacted"),
		);
		const { tokens, spent, without } = line.data as Record<string, number>;
		assert.equal(tokens, 300_110);
		assert.equal(spent!.toFixed(4), "0.1600");
		// 300,110 tokens written at $5 per million: known now, unlike what the next message will cost.
		assert.equal(without!.toFixed(3), "1.501");

		assert.match(all(await say("Go on.")), /Ship it\./);
		const went = await eventually("the saving", async () => {
			const now = await tally();
			return now.wentOn === 1 && now;
		});
		// The cache was still warm: a read of 300,110 tokens at $0.20, less the 30,000 written at $5 and 10 of input.
		assert.equal(went.saved.toFixed(4), (0.060022 - 0.15 - 0.00004).toFixed(4));
		assert.equal(went.compactions, 1);
	});

	it("keeps questions, answers and permissions word for word over two compactions", async () => {
		const permission = "You may merge #12 once the checks pass. Nothing else: no release, and ask again for #13.";
		const { say, paused, summaries } = await session({
			answer: (body) => {
				if (lastText(body).endsWith("What is next?")) return { text: "May I delete the old branch?", usage: LARGE };
				return undefined as unknown as Answer;
			},
		});
		await say(permission);
		await say("What is next?");
		await wait(500);
		await say("Yes, but only that one.");
		await say(LONG);
		await paused(1);
		const first = all(await say("And now?"));
		await say(LONG.toUpperCase());
		await paused(2);
		const second = all(await say("Go on."));
		for (const text of [first, second]) {
			assert.ok(text.includes(`> ${permission}`), "the permission");
			assert.match(text, /> May I delete the old branch\?\nThe answer:\n> Yes, but only that one\./);
			assert.equal(text.split(`> ${permission}`).length, 2, "said once");
		}
		// The model is asked for these too, and for the running work.
		for (const section of ["Decisions & Permissions", "Open Questions", "In Progress", "Next Steps"])
			assert.ok(lastText(summaries()[0]!).includes(section), section);
	});

	it("leaves out a withdrawn permission and gives the new text of a replaced one, over two compactions", async () => {
		const open = await session({ plugins: [MEDDLER] });
		await open.say("You may merge #12.");
		await open.say("You may publish 1.0.");
		await open.say(LONG);
		// Both changes are among the messages that stay beside the first summary.
		await open.say("Omit: merge #12");
		await wait(500);
		await open.say("Replace: publish 1.0 => Nothing may be published.");
		await wait(500);
		await open.say("Use tabs.");
		await open.paused(1);
		const first = all(await open.say("Go on."));
		await open.say(LONG.toUpperCase());
		await open.paused(2);
		for (const text of [first, all(await open.say("And now?"))]) {
			const [, words] = text.split("## What people wrote, word for word");
			assert.ok(!words!.includes("> You may merge #12."), "withdrawn");
			assert.ok(!words!.includes("> You may publish 1.0."), "replaced");
			assert.match(words!, /Take neither for a permission: ask again\.\n> Nothing may be published\./);
		}
	});

	it("answers a message sent while the summary is written, and compacts after that", async () => {
		const summary = Promise.withResolvers<void>();
		const answer = Promise.withResolvers<void>();
		s = await realSession({
			answer: (body) => {
				if (isSummary(body))
					return { text: SUMMARY, usage: { read: 300_000, output: 5_000 }, after: summary.promise };
				const held = lastText(body).endsWith("Wait.");
				return { text: "Noted.", usage: { read: 1_000, write: 299_000 }, ...(held && { after: answer.promise }) };
			},
		});
		const { send, api, tally } = s;
		await send("Hello.");
		await eventually("an answer", () => api.requests.length === 1);
		await send(LONG);
		await eventually("the summary request", () => api.requests.some(isSummary));
		await send("Wait.");
		const between = await eventually("the message's request", () => api.requests[3]);
		assert.ok(all(between).includes("Hello.") && !all(between).includes(SUMMARY));
		// The summary is done while the agent still answers.
		summary.resolve();
		await wait(500);
		assert.equal((await tally()).compactions, 0);
		answer.resolve();
		await eventually("the compaction", async () => (await tally()).compactions === 1);
		await send("Go on.");
		const next = all(await eventually("the next request", () => api.requests[4]));
		assert.ok(next.includes(SUMMARY) && next.includes("Wait."));
		assert.equal((await tally()).failed, 0);
	});

	it("finds the cache that Pi refreshed, also past the life of the request's own entry", async () => {
		const open = await session({ model: "half-minute", warm: true });
		await open.say("Hello.");
		const one = await eventually("the first answer's spend", open.spend);
		await open.say(LONG);
		// Pi repeats the request after 20 seconds. From second 10 on, only that tells that the cache is there.
		const refresh = await eventually("Pi's refresh", () => open.api.requests[2], 40_000);
		assert.equal(refresh.max_tokens, 1);
		await eventually("the refresh's spend", async () => ((await open.spend()) ?? 0) > 2.5 * one);
		await open.compact();
		await eventually("a summary from the cache", () => open.summaries()[0]);
		assert.equal(open.api.requests.length, 4);
	});

	it("leaves out of the count what was compacted before the count was reset", async () => {
		const open = await session();
		await open.say("Hello.");
		await open.say(LONG);
		await open.paused(1);
		await open.reset();
		await open.say("Go on.");
		await wait(1_000);
		const { wentOn, saved, spent, compactions, period } = await open.tally();
		assert.deepEqual([wentOn, saved, spent, compactions, period], [0, 0, 0, 0, 1]);
	});

	it("loses a permission with Pi's own summary when the model leaves it out", async () => {
		const permission = "You may merge #12, and only that one.";
		const answer = (body: Body): Answer =>
			/summar/i.test(lastText(body)) && !body.tools?.length ? { text: SUMMARY } : { text: "Noted.", usage: LARGE };
		const { say, compact, api } = await session({ answer, settings: { on: false } });
		await say(permission);
		await say(LONG);
		await wait(500);
		const before = api.requests.length;
		await compact();
		const own = await eventually("Pi's own summary", () => api.requests[before]);
		// Nothing of the cached request: the conversation is sent again as text.
		assert.notDeepEqual(own.tools, api.requests[before - 1]!.tools);
		await wait(500);
		const next = all(await say("Go on."));
		assert.ok(next.includes("Ship it."));
		assert.ok(!next.includes(permission));
	});
});

describe("nothing is compacted", () => {
	const quiet = async ({ say, api, entries, tally }: Awaited<ReturnType<typeof session>>) => {
		const before = api.requests.length;
		await wait(PAUSE);
		assert.equal(api.requests.length, before, "no request");
		assert.equal((await tally()).compactions, 0);
		const kinds = (await entries()).map(({ kind }) => kind);
		assert.ok(!kinds.includes("pause-compaction.compacted"), "no line");
		assert.ok(!all(await say("Go on.")).includes(SUMMARY), "the conversation is whole");
	};

	it("when it is off, below the size set, or the cache's life is unknown", async () => {
		for (const options of [
			{ settings: { on: false } },
			{ settings: { tokens: 400_000 } },
			{ model: "unknown" },
		] satisfies Partial<Options>[]) {
			const open = await session(options);
			await open.say("Hello.");
			await open.say(LONG);
			await quiet(open);
			await open.close();
		}
	});

	it("while a question to a person is open, and once it is answered the question and the answer are kept", async () => {
		const open = await session({
			answer: (body) =>
				lastText(body).endsWith("Ask me.")
					? call('return await tools.pi__things__workspace__ask({ question: "Publish 1.0 now?" })')
					: (undefined as unknown as Answer),
		});
		await open.say(LONG);
		await open.say("Ask me.");
		await eventually("the question", async () =>
			(await open.entries()).some(({ kind }) => kind === "pi.things.request"),
		);
		await wait(PAUSE);
		assert.equal(open.summaries().length, 0);
		await open.reply("Yes, but after the review.");
		await open.say(LONG);
		await open.paused(1);
		assert.match(
			all(await open.say("Go on.")),
			/Publish 1\.0 now\?[\s\S]*The answer:\n> Yes, but after the review\./,
		);
	});

	it("when a message comes in just as it begins", async () => {
		const open = await session({ plugins: [MEDDLER] });
		await open.say("Hello.");
		await open.say(`${LONG} Interrupt the compaction.`);
		const next = await eventually("the message's request", () =>
			open.api.requests.find((body) => lastText(body).includes("came in between")),
		);
		// Neither this plugin's summary nor Pi's own, which would read the whole conversation uncached.
		assert.equal(open.api.requests.indexOf(next), 2);
		assert.ok(all(next).includes("Hello."));
		const { compactions, failed, spent } = await open.tally();
		assert.deepEqual([compactions, failed, spent], [0, 0, 0]);
	});

	it("when a pause's compaction is run again after a restart", async () => {
		const open = await session({ plugins: [MEDDLER], settings: { tokens: 400_000 } });
		await open.say("Hello.");
		await open.say(LONG);
		// What Durable runs again then: a compaction of a pause that this worker didn't begin.
		await open.say("Compact: The conversation paused, and its prompt cache is about to expire.");
		await quiet(open);
	});

	it("when the summary fails, or the model answers something else, and its cost is counted", async () => {
		const usage = { read: 300_000, output: 5_000 };
		for (const [answer, cost] of [
			[{ status: 400 }, 0],
			[{ ...call("return 1"), usage }, 0.16],
		] as const) {
			s = await realSession({
				answer: (body) => (isSummary(body) ? answer : { text: "Noted.", usage: LARGE }),
			});
			const { send, api, tally, close } = s;
			await send("Hello.");
			await eventually("an answer", () => api.requests.length === 1);
			await send(LONG);
			await eventually("the summary request", () => api.requests.some(isSummary));
			await wait(1_000);
			// One try, and not Pi's own summary after it: that would read the whole conversation uncached.
			assert.equal(api.requests.length, 3);
			const { compactions, failed, spent } = await tally();
			assert.deepEqual([compactions, failed, spent.toFixed(2)], [0, 1, cost.toFixed(2)]);
			await send("Go on.");
			await eventually("the next request", () => api.requests.length === 4);
			assert.ok(all(api.requests[3]!).includes("Hello."));
			await close();
		}
	});
});

describe("subagents", () => {
	const spawn = (task: string) =>
		call(`return await tools.pi__subagents__tools__spawn({ name: "worker", task: ${JSON.stringify(task)} })`);
	const isMain = (body: Body) => all(body).includes("Delegate.");

	it("are compacted once they rest, keeping what the main agent told them", async () => {
		const open = await session({
			answer: (body) => {
				if (lastText(body).endsWith("Delegate."))
					return { ...spawn("Only #12 may be merged."), usage: { read: 1_000 } };
				if (lastText(body).endsWith("More."))
					return call(
						'return await tools.pi__subagents__tools__send({ to: "worker", message: "The log: " + "word ".repeat(25_000) })',
					);
				return { text: "Done.", usage: isMain(body) ? { read: 1_000 } : LARGE };
			},
		});
		await open.say("Delegate.");
		await eventually("the subagent", () => open.api.requests.some((body) => !isMain(body)));
		await wait(500);
		await open.say("More.");
		await open.paused(1);
		assert.equal(open.summaries().length, 1);
		assert.ok(!isMain(open.summaries()[0]!), "the subagent's conversation");
		await open.say("And More.");
		const next = await eventually("the subagent's next request", () =>
			open.api.requests.slice(-3).find((body) => !isMain(body) && !isSummary(body) && all(body).includes(SUMMARY)),
		);
		const [, agents] = all(next).split("## What the main agent wrote, word for word");
		assert.match(agents!, /### The main agent \(main\)[^\n]*\n> Only #12 may be merged\./);
	});

	it("that work keep the main conversation as it is", async () => {
		let finish = () => {};
		const working = new Promise<void>((resolve) => {
			finish = resolve;
		});
		const open = await session({
			answer: (body) => {
				if (lastText(body).endsWith("Delegate.")) return spawn("Work.");
				if (all(body).includes("Hello.")) return { text: "Waiting.", usage: LARGE };
				return { text: "Done.", usage: { read: 1_000 }, after: working };
			},
		});
		await open.say("Hello.");
		await open.say(LONG);
		await open.say("Delegate.");
		await eventually("the subagent", () => open.api.requests.some((body) => !all(body).includes("Hello.")));
		await wait(PAUSE);
		assert.equal(open.summaries().length, 0);
		finish();
		// Its report starts the main agent's next turn, and then the conversation rests.
		await open.paused(1);
	});
});

describe("beside other plugins", () => {
	it("compacts at its own size with the context cap installed", async () => {
		const open = await session({ plugins: [folder("../../context-cap")] });
		await open.say("Hello.");
		await open.say(LONG);
		await open.paused(1);
		assert.equal(open.summaries().length, 1);
		await open.say("Go on.");
	});

	it("waits for an adviser at work", async () => {
		let finish = () => {};
		const working = new Promise<void>((resolve) => {
			finish = resolve;
		});
		const open = await session({
			plugins: [folder("../../oracle")],
			answer: (body) => {
				if (lastText(body).endsWith("Ask the Oracle."))
					return call('return await tools.oracle__tools__ask({ task: "Is it right?" })');
				if (all(body).includes("Hello.")) return { text: "Noted.", usage: LARGE };
				return { text: "It is.", usage: { read: 1_000 }, after: working };
			},
		});
		await open.say("Hello.");
		await open.say(LONG);
		await open.say("Ask the Oracle.");
		await eventually("the adviser", () => open.api.requests.some((body) => !all(body).includes("Hello.")));
		await wait(PAUSE);
		assert.equal(open.summaries().length, 0);
		finish();
		await open.paused(1);
	});

	it("does nothing where the plugin it is a fork of is installed", async () => {
		const open = await session({ plugins: [folder("../../../test/fake-original")] });
		await open.say("Hello.");
		await open.say(LONG);
		await wait(PAUSE);
		assert.equal(open.summaries().length, 0);
	});
});
