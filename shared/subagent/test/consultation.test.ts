// How an adviser is started, reports and ends, on a session's worker with a model the test answers for. Oracle and
// Developer stand for the four plugins, which share all of this.
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import {
	cpSync,
	existsSync,
	mkdirSync,
	mkdtempSync,
	readFileSync,
	realpathSync,
	rmSync,
	symlinkSync,
	writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { it, type TestContext } from "node:test";
import { fileURLToPath } from "node:url";
import { BACKGROUND_CONTEXT as context, until } from "@earendil-works/pi-roam/v1";
import { ThisDevice } from "@earendil-works/pi-roam/v1/environments";
import { conversationId, type conversationKey } from "@earendil-works/pi-roam/v1/harness";
import { OneThing } from "@earendil-works/pi-roam/v1/server";
import {
	builtInPlugin,
	owner,
	TEST_MODEL_PROVIDER,
	testHarness,
	testServer,
	within,
} from "@earendil-works/pi-roam/v1/testing";
import { type AssistantMessage, fauxAssistantMessage, fauxToolCall, LiveDoc } from "@earendil-works/pi-roam/v1/worker";
import { SessionSettings } from "@earendil-works/pi-roam/v1/worker/harness";
import { stopConversation } from "@earendil-works/pi-roam/v1/worker/sessions";

/** Pi Roam's own plugins that the tools call. */
const BUILT_IN = ["subagents", "providers", "environments"].map((name) => builtInPlugin(name));

const root = (plugin: string) => fileURLToPath(new URL(`../../../plugins/${plugin}/`, import.meta.url));

type Message = { readonly role: string; readonly content: unknown };
/** One request of the model: who makes it, and what it was told last. */
type Request = {
	readonly who: "main" | "oracle" | "developer" | string;
	readonly last: string;
	readonly all: string;
};
type Settled = Extract<SessionSettings, { known: true }>;
type Reply = AssistantMessage | string;
const script = (code: string) => fauxAssistantMessage([fauxToolCall("codemode", { code })], { stopReason: "toolUse" });

const text = (value: unknown): string =>
	typeof value === "string"
		? value
		: Array.isArray(value)
			? value.map((part) => (part as { text?: string }).text ?? "").join("\n")
			: "";

/** A session whose model answers each request with what `answer` says. */
async function session(
	t: TestContext,
	answer: (request: Request, beforeRestart: boolean) => Reply | Promise<Reply>,
	plugins: readonly string[] = [root("oracle"), root("developer")],
) {
	const folder = realpathSync(mkdtempSync(join(tmpdir(), "consultation-")));
	// The last opened is closed first, also when a step below fails: a server left open keeps the process alive for ever.
	mkdirSync(join(folder, "sub"));
	const open: (() => unknown)[] = [() => rmSync(folder, { recursive: true, force: true })];
	t.after(async () => {
		for (const close of open.toReversed()) await close();
	});
	const server = await testServer({ plugins: [...plugins, TEST_MODEL_PROVIDER] }, context);
	open.push(() => server.close(context));
	const location = await server.host.root(async (ctx) => {
		const { thing } = await ctx.get(OneThing, { kind: ThisDevice.name });
		return { machine: (await until(thing, (value) => value !== "", within("this device", ctx))) as never, folder };
	}, context);
	const h = await testHarness(
		server,
		{ plugins: [...plugins, ...BUILT_IN], settings: "agent thing", location },
		context,
	);
	open.push(() => h.close(context));
	let restarted = false;
	const asked: Request[] = [];
	const step = async (
		transcript: { readonly messages?: readonly Message[] },
		options?: { readonly signal?: AbortSignal },
	) => {
		const messages = transcript.messages ?? [];
		const all = JSON.stringify(transcript);
		const first = text(messages.find(({ role }) => role === "user")?.content);
		const who = all.includes("You are Oracle")
			? "oracle"
			: all.includes("You are the Developer")
				? "developer"
				: (/THREAD (\w+)/.exec(first)?.[1] ?? "main");
		const request = { who, last: text(messages.at(-1)?.content), all };
		asked.push(request);
		// As a real model: a stop, and the end of the worker, end the request.
		const stopped = new Promise<Reply>((resolve) => {
			options?.signal?.addEventListener("abort", () =>
				resolve(fauxAssistantMessage([], { stopReason: "aborted", errorMessage: "aborted" })),
			);
		});
		const reply = await Promise.race([answer(request, !restarted), stopped]);
		return typeof reply === "string" ? fauxAssistantMessage(reply) : reply;
	};
	h.respond(Array.from({ length: 200 }, () => step as never));
	const settings = async () => {
		const now = await until(
			await h.host.registry(SessionSettings, context),
			(value) => value?.known === true,
			context,
		);
		assert(now?.known === true);
		return now;
	};
	return {
		h,
		asked,
		/** From now on `answer` is told that Pi was restarted. */
		restarting: () => {
			restarted = true;
		},
		folder,
		/** The first request of `who` whose last message matches, once it is there. */
		seen: async (who: string, what: RegExp) => {
			const end = Date.now() + 20_000;
			for (;;) {
				const found = asked.find((each) => each.who === who && what.test(each.last));
				if (found !== undefined) return found.last;
				if (Date.now() > end)
					throw new Error(
						`${who} never got ${what}: ${JSON.stringify(
							asked.map((a) => [a.who, a.last]),
							null,
							1,
						)}`,
					);
				await new Promise((resolve) => setTimeout(resolve, 20));
			}
		},
		/** Whether any request of `who` ended with such a message. */
		got: (who: string, what: RegExp) => asked.some((each) => each.who === who && what.test(each.last)),
		subagent: async (name: string) => {
			const found = [...(await settings()).conversations].find(([, each]) => each.name === name);
			assert(found, `no subagent ${name}`);
			return { key: found[0], ...found[1] };
		},
		/** The subagent called `name`, once it is listed. */
		listed: async (name: string) => {
			const found = (now: Settled) => [...now.conversations].find(([, each]) => each.name === name);
			const now = await until(
				await h.host.registry(SessionSettings, context),
				(value) => value?.known === true && found(value) !== undefined,
				within(`${name} listed`, context),
			);
			return { key: found(now as Settled)![0] };
		},
		/** Waits until nothing of the conversation runs or is queued. */
		idle: async (key: ReturnType<typeof conversationKey>) => {
			const { durable } = await h.harness(context);
			const end = Date.now() + 20_000;
			while ((await durable.snapshot(LiveDoc, conversationId(key), context))?.run !== undefined) {
				if (Date.now() > end) throw new Error("it never rests");
				await new Promise((resolve) => setTimeout(resolve, 20));
			}
		},
		archived: async (name: string) =>
			until(
				await h.host.registry(SessionSettings, context),
				(now) =>
					now?.known === true &&
					[...now.conversations.values()].some((each) => each.name === name && each.archived === true),
				within(`${name} put away`, context),
			),
		/** A person's message to a subagent. */
		write: async (key: ReturnType<typeof conversationKey>, words: string) => {
			const { person, name } = await owner(server, context);
			await (await h.harness(context)).submit(
				key,
				{ text: words, requestId: randomUUID(), author: { kind: "person", person, name } as never },
				context,
			);
		},
		stop: async (key: ReturnType<typeof conversationKey>) => stopConversation(await h.harness(context), key, context),
	};
}

/** A copy of the Oracle with `from` in `file` replaced: for what only chance brings about in the real one. */
function patched(t: TestContext, file: string, ...changes: readonly string[]): string {
	const folder = realpathSync(mkdtempSync(join(tmpdir(), "consultation-plugin-")));
	t.after(() => rmSync(folder, { recursive: true, force: true }));
	symlinkSync(fileURLToPath(new URL("../../../node_modules", import.meta.url)), join(folder, "node_modules"));
	const copy = join(folder, "oracle");
	cpSync(root("oracle"), copy, {
		recursive: true,
		filter: (from) => !/node_modules|\/test($|\/)/.test(from.slice(root("oracle").length - 1)),
	});
	let code = readFileSync(join(copy, file), "utf8");
	for (let n = 0; n < changes.length; n += 2) {
		assert(code.includes(changes[n]!), `${file} no longer has ${changes[n]}`);
		code = code.replace(changes[n]!, changes[n + 1]!);
	}
	writeFileSync(join(copy, file), code);
	return copy;
}

/** Resolved from outside. */
function gate() {
	let open = () => {};
	const opened = new Promise<void>((resolve) => {
		open = resolve;
	});
	return { opened, open };
}

const ASK = "tools.oracle__tools__ask";
const LOCK = "Oracle: Is the lock needed?";
const spawnThread = (name: string, task: string) =>
	`await tools.pi__subagents__tools__spawn({ name: "${name}", task: ${JSON.stringify(`THREAD ${name}. ${task}`)} });`;

it("answers at once and reports later, while the asking agent goes on", async (t) => {
	const thinking = gate();
	const s = await session(t, async ({ who, last }) => {
		if (who === "oracle") {
			await thinking.opened;
			return "Yes, it is needed.";
		}
		return last.endsWith("\nGo") ? script(`return await ${ASK}({ task: "Is the lock needed?" })`) : "Fine.";
	});
	assert.equal((await s.h.ask("Go", context)).status, "done", "the turn ends while the oracle thinks");
	assert.match(await s.seen("main", /"started"/), /"name":"Oracle: Is the lock needed\?","model":"Faux\/faux-/);
	assert.equal((await s.h.ask("Are you there?", context)).status, "done");
	assert.equal(s.got("main", /report on/), false);
	thinking.open();
	const report = await s.seen("main", /report on/);
	assert.match(
		report,
		/<sender kind="subagent" conversation="\d+" name="Oracle: Is the lock needed\?" outcome="answered"\/>/,
	);
	assert.match(
		report,
		/"\/>\nYes, it is needed\.\n\nThis is the Oracle's report on "Is the lock needed\?" \(Faux\/.*another model's advice/,
	);
	await s.archived(LOCK);
	// People who open it see the question first: its role is in its system prompt.
	assert.match(await s.seen("oracle", /./), /^<sender [^\n]*\/>\nIs the lock needed\?$/);
	assert.doesNotMatch(s.asked.find(({ who }) => who === "main")!.all, /You are Oracle/);
});

it("says an answer once when the main agent wrote to the adviser meanwhile, and still reports one it wrote after", async (t) => {
	const thinking = gate();
	const s = await session(t, async ({ who, last }) => {
		if (who === "oracle") {
			if (last.includes("And the other lock?")) return "Both are needed.";
			if (last.endsWith("And now?")) return "Not now.";
			await thinking.opened;
			return script("return 1");
		}
		if (last.endsWith("\nGo")) return script(`return await ${ASK}({ task: "Is the lock needed?" })`);
		if (last.includes("Write to it"))
			return script(
				`return await tools.pi__subagents__tools__send({ to: "${LOCK}", message: "And the other lock?" })`,
			);
		return last.includes("Next") ? script(`return await ${ASK}({ task: "And now?" })`) : "Fine.";
	});
	await s.h.ask("Go", context);
	await s.h.ask("Write to it", context);
	thinking.open();
	await s.seen("main", /Both are needed/);
	await s.archived(LOCK);
	await s.h.ask("Next", context);
	assert.match(await s.seen("main", /report on/), /Not now\./);
	const told = s.asked.filter(({ who, last }) => who === "main" && last.includes("Both are needed"));
	assert.equal(told.length, 1);
});

it("gives the answer in the call that waits, and no report", async (t) => {
	const s = await session(t, ({ who, last }) => {
		if (who === "oracle") return "Yes.";
		return last.endsWith("\nGo")
			? script(`return await ${ASK}({ task: "Is the lock needed?", wait: true })`)
			: "Fine.";
	});
	await s.h.ask("Go", context);
	assert.match(await s.seen("main", /"answer"/), /\{"answer":"Yes\.","model":"Faux\/faux-/);
	await s.archived(LOCK);
	assert.equal(s.got("main", /report on/), false);
});

it("reports to the thread that asked, and passes on what the thread then answers", async (t) => {
	const thinking = gate();
	const s = await session(t, async ({ who, last }) => {
		if (who === "oracle") {
			await thinking.opened;
			return "Yes.";
		}
		if (who === "Locks" && last.includes("THREAD"))
			return script(`return await ${ASK}({ task: "Is the lock needed?" })`);
		if (who === "Locks") return last.includes("report on") ? "I keep the lock." : "I wait for the oracle.";
		return last.endsWith("\nGo") ? script(spawnThread("Locks", "Look at them.")) : "Fine.";
	});
	await s.h.ask("Go", context);
	await s.seen("main", /I wait for the oracle/);
	thinking.open();
	assert.match(await s.seen("Locks", /report on/), /\nYes\.\n\nThis is/);
	assert.match(await s.seen("main", /I keep the lock/), /name="Locks" outcome="answered"/);
	assert.equal(s.got("main", /report on/), false);
	await s.archived(LOCK);
});

for (const how of ["stopped", "archived"] as const)
	it(`gives the main agent the report of a thread that was ${how} meanwhile`, async (t) => {
		const thinking = gate();
		const s = await session(t, async ({ who, last }) => {
			if (who === "oracle") {
				if (!last.includes("And this?")) await thinking.opened;
				else await new Promise(() => {});
				return "Yes.";
			}
			if (who === "Locks" && last.includes("THREAD"))
				return script(
					`await ${ASK}({ task: "Is the lock needed?" }); await ${ASK}({ task: "And this?", wait: true });`,
				);
			if (last.endsWith("\nGo")) return script(spawnThread("Locks", "Look at them."));
			return last.includes("Put it away")
				? script('await tools.pi__subagents__tools__stop({ name: "Locks", archive: true })')
				: "Fine.";
		});
		await s.h.ask("Go", context);
		await s.seen("oracle", /And this/);
		if (how === "stopped") await s.stop((await s.subagent("Locks")).key);
		else {
			await s.h.ask("Put it away", context);
			await s.archived("Locks");
		}
		thinking.open();
		const report = await s.seen("main", /report on "Is the lock/);
		assert.match(
			report,
			new RegExp(`"Locks" asked for it and was ${how} before it came, so you get it\\.\\n\\nYes\\.`),
		);
		assert.equal(s.got("Locks", /report on/), false);
	});

it("tries the next model when the account can't use one, and reports any other failure", async (t) => {
	let tries = 0;
	const s = await session(t, ({ who, last }) => {
		if (who === "oracle")
			return last.includes("Broken") || tries++ === 0
				? fauxAssistantMessage([], {
						stopReason: "error",
						errorMessage: last.includes("Broken") ? "invalid request" : "404 model not found",
					})
				: "Yes.";
		if (last.endsWith("\nGo")) return script(`return await ${ASK}({ task: "Is the lock needed?" })`);
		return last.includes("Try") ? script(`return await ${ASK}({ task: "Broken", title: "Is it broken?" })`) : "Fine.";
	});
	await s.h.ask("Go", context);
	assert.match(await s.seen("main", /report on/), /\nYes\.\n\nThis is/);
	assert.match(await s.seen("oracle", /takes over/), /Do the task above/);
	await s.h.ask("Try", context);
	const failure = await s.seen("main", /gave no answer/);
	assert.match(failure, /outcome="failed"/);
	assert.match(failure, /The Oracle .*gave no answer on "Is it broken\?"\. Nothing more comes.*invalid request/s);
});

it("reports a person's stop, and is silent when the main agent stopped it itself", async (t) => {
	const s = await session(t, async ({ who, last }) => {
		if (who === "oracle") return new Promise<never>(() => {});
		if (last.endsWith("\nGo")) return script(`return await ${ASK}({ task: "Is the lock needed?" })`);
		if (last.includes("Again")) return script(`return await ${ASK}({ task: "And now?" })`);
		if (last.includes("Stop it"))
			return script('await tools.pi__subagents__tools__stop({ name: "Oracle: And now?" })');
		return "Fine.";
	});
	await s.h.ask("Go", context);
	await s.seen("oracle", /lock/);
	await s.stop((await s.subagent(LOCK)).key);
	assert.match(await s.seen("main", /gave no answer/), /outcome="stopped".*It was stopped before it answered\.$/s);
	await s.h.ask("Again", context);
	await s.seen("oracle", /now/);
	await s.h.ask("Stop it", context);
	await s.archived("Oracle: And now?");
	await s.h.ask("Anything new?", context);
	assert.equal(s.got("main", /on "And now\?"/), false);
});

it("goes on after a restart of Pi, and reports to a call that no longer waits", async (t) => {
	const s = await session(t, async ({ who, last }, before) => {
		if (who === "oracle") return before ? new Promise<never>(() => {}) : "Yes.";
		return last.endsWith("\nGo")
			? script(`return await ${ASK}({ task: "Is the lock needed?", wait: true })`)
			: "Fine.";
	});
	void s.h.ask("Go", context).catch(() => {});
	await s.seen("oracle", /lock/);
	s.restarting();
	await s.h.restart(context);
	assert.match(await s.seen("main", /report on/), /\nYes\.\n\nThis is/);
	await s.archived(LOCK);
});

it("starts no second one on the same question, no more than six, and none by an adviser", async (t) => {
	const s = await session(t, async ({ who, last }) => {
		if (who === "oracle") {
			if (/refused/.test(last)) return "Done.";
			if (!last.includes("nested")) return new Promise<never>(() => {});
			return script(`return await ${ASK}({ task: "x" }).catch((error) => "refused " + error)`);
		}
		if (last.includes("Nested")) return script(`return await ${ASK}({ task: "nested" })`);
		if (last.includes("Twice"))
			return script(`await ${ASK}({ task: "a" }); return await ${ASK}({ task: "a" }).catch((e) => "refused " + e)`);
		if (last.includes("Many"))
			return script(
				`const all = await Promise.all([1, 2, 3, 4, 5, 6].map((n) => ${ASK}({ task: "b" + n }).then(() => "ok", (e) => "refused " + e))); return all`,
			);
		return "Fine.";
	});
	await s.h.ask("Nested", context);
	assert.match(await s.seen("oracle", /refused/), /An adviser can't start another one/);
	await s.archived("Oracle: nested");
	await s.h.ask("Twice", context);
	assert.match(await s.seen("main", /refused/), /"Oracle: a" is already at work on exactly this/);
	await s.h.ask("Many", context);
	const many = await s.seen("main", /6 advisers are at work already/);
	assert.equal(many.match(/"ok"/g)?.length, 5, many);
});

it("stops a chain of reports that each start another adviser", async (t) => {
	let round = 0;
	const s = await session(t, ({ who, last }) => {
		if (who === "oracle") return "Ask again.";
		if (last.endsWith("\nGo") || last.includes("report on"))
			return script(`return await ${ASK}({ task: "Round ${++round}" }).catch((e) => "refused " + e)`);
		return "Fine.";
	});
	await s.h.ask("Go", context);
	assert.match(await s.seen("main", /refused/), /Each of the last 5 reports led to another adviser/);
	assert.equal(round, 7);
});

it("lets one developer at a time change the files of a folder, whatever name it is given by", async (t) => {
	const other = realpathSync(mkdtempSync(join(tmpdir(), "consultation-")));
	t.after(() => rmSync(other, { recursive: true, force: true }));
	mkdirSync(join(other, "repo", "sub"), { recursive: true });
	const s = await session(t, async ({ who, last }) => {
		if (who === "developer") return new Promise<never>(() => {});
		if (!last.endsWith("\nGo")) return "Fine.";
		const folders = [
			undefined,
			join(s.folder, "sub"),
			join(other, "to-here"),
			join(other, "to-repo"),
			join(other, "repo"),
			join(other, "to-repo", "sub"),
			join(other, "missing"),
			// Where the disk takes both for one, as macOS does.
			...(existsSync(join(other, "REPO")) ? [join(other, "REPO")] : []),
		];
		const calls = folders.map((folder, n) => ({ task: `Do ${n}`, folder }));
		return script(
			`const all = []; for (const call of ${JSON.stringify(calls)}) ` +
				"all.push(await tools.developer__tools__implement(call).then(() => 'ok', ({ message }) => message)); return all",
		);
	});
	symlinkSync(s.folder, join(other, "to-here"));
	symlinkSync(join(other, "repo"), join(other, "to-repo"));
	await s.h.ask("Go", context);
	const said = await s.seen("main", /changing files/);
	const busy = (n: number, folder: string) =>
		`"Developer: Do ${n}" is already changing files in ${folder}. Wait for its report, or give this one another checkout as \`folder\`.`;
	const all = JSON.parse(said.slice(said.indexOf("["))) as string[];
	assert.deepEqual(all.slice(0, 6), [
		"ok",
		busy(0, s.folder),
		busy(0, s.folder),
		"ok",
		busy(3, join(other, "repo")),
		busy(3, join(other, "repo")),
	]);
	assert.match(all[6]!, /missing can't be read/);
	if (all.length > 7) assert.equal(all[7], busy(3, join(other, "repo")));
});

it("stops an adviser when its time is over, and says so", async (t) => {
	const hasty = patched(t, "worker.ts", "minutes: 45", "minutes: 0.01");
	const s = await session(
		t,
		({ who, last }) => {
			if (who === "oracle") return new Promise<never>(() => {});
			return last.endsWith("\nGo") ? script(`return await ${ASK}({ task: "Is the lock needed?" })`) : "Fine.";
		},
		[hasty],
	);
	await s.h.ask("Go", context);
	assert.match(await s.seen("main", /gave no answer/), /outcome="failed".*had worked for its 0\.01 minutes/s);
	await s.archived(LOCK);
});

it("keeps a folder to a developer that works on after its report, as somebody wrote to it", async (t) => {
	const first = gate();
	const second = gate();
	const implement = (n: number) =>
		script(`return await tools.developer__tools__implement({ task: "Do ${n}" }).catch((e) => "refused " + e)`);
	const s = await session(t, async ({ who, last }) => {
		if (who === "developer") {
			await (last.includes("Do 1") ? first : last.includes("And this") ? second : gate()).opened;
			return "Done.";
		}
		if (last.endsWith("\nGo")) return implement(1);
		if (last.includes("report on")) return implement(2);
		return last.includes("Try again") ? implement(3) : "Fine.";
	});
	await s.h.ask("Go", context);
	await s.seen("developer", /Do 1/);
	await s.write((await s.subagent("Developer: Do 1")).key, "And this too, please.");
	first.open();
	await s.seen("developer", /And this/);
	assert.match(await s.seen("main", /refused/), /"Developer: Do 1" has reported, but works on in /);
	second.open();
	await s.idle((await s.subagent("Developer: Do 1")).key);
	await s.h.ask("Try again", context);
	await s.seen("developer", /Do 3/);
});

it("gives the task and its time to the next model when the first is gone before it began", async (t) => {
	const s = await session(
		t,
		({ who, last }) => {
			if (who === "oracle") return new Promise<never>(() => {});
			return last.endsWith("\nGo") ? script(`return await ${ASK}({ task: "Is the lock needed?" })`) : "Fine.";
		},
		[
			patched(
				t,
				"shared/consultation.ts",
				"runtime.models.getModel(model.provider, model.model) === undefined",
				"attempt === 0",
				"(input.minutes * 60_000)",
				"1_000",
			),
		],
	);
	await s.h.ask("Go", context);
	assert.match(await s.seen("oracle", /./), /\nIs the lock needed\?$/);
	assert.match(await s.seen("main", /gave no answer/), /had worked for its 45 minutes/);
});

it("gives the next model no work once the time is up, however close the two come", async (t) => {
	const s = await session(
		t,
		({ who, last }) => {
			if (who === "oracle" && /takes over/.test(last)) return new Promise<never>(() => {});
			if (who === "oracle")
				return fauxAssistantMessage([], { stopReason: "error", errorMessage: "404 model not found" });
			return last.endsWith("\nGo") ? script(`return await ${ASK}({ task: "Is the lock needed?" })`) : "Fine.";
		},
		[
			patched(
				t,
				"shared/consultation.ts",
				"(input.minutes * 60_000)",
				"600",
				// Right before the commit that gives it the task: the time ends here, with nothing at work to stop.
				"const conversation = (await runtime.conversation(adviser, context))!;",
				"const conversation = (await runtime.conversation(adviser, context))!;\n" +
					"if (attempt > 0) await new Promise((resolve) => setTimeout(resolve, 2000));",
			),
		],
	);
	await s.h.ask("Go", context);
	assert.match(await s.seen("main", /gave no answer/), /had worked for its 45 minutes/);
	await s.archived(LOCK);
	assert.equal(s.asked.filter(({ who }) => who === "oracle").length, 1);
});

it("reports it when the next model is refused, long after the call", async (t) => {
	const thinking = gate();
	const s = await session(
		t,
		async ({ who, last }) => {
			if (who === "oracle") {
				await thinking.opened;
				return fauxAssistantMessage([], { stopReason: "error", errorMessage: "404 model not found" });
			}
			return last.endsWith("\nGo") ? script(`return await ${ASK}({ task: "Is the lock needed?" })`) : "Fine.";
		},
		[
			patched(
				t,
				"shared/consultation.ts",
				"agent.setModel({ conversation: key, model }",
				'agent.setModel({ conversation: key, model: { ...model, model: "gone" as never } }',
			),
		],
	);
	await s.h.ask("Go", context);
	assert.match(await s.seen("main", /"started"/), /Oracle/);
	thinking.open();
	assert.match(await s.seen("main", /gave no answer/), /outcome="failed".*can't be used: .*gone/s);
	await s.archived(LOCK);
});

/** An Oracle that waits a second between its place in the list and its task. */
const slow = (t: TestContext) =>
	patched(
		t,
		"shared/consultation.ts",
		"give: async ({ input, state }, runtime, context) => {",
		"give: async ({ input, state }, runtime, context) => {\nawait new Promise((resolve) => setTimeout(resolve, 1000));",
	);

it("holds a person's stop that comes before the task reached it", async (t) => {
	const s = await session(
		t,
		({ who, last }) => {
			if (who === "oracle") return "Too late.";
			return last.endsWith("\nGo") ? script(`return await ${ASK}({ task: "Is the lock needed?" })`) : "Fine.";
		},
		[slow(t)],
	);
	const turn = s.h.ask("Go", context);
	await s.stop((await s.listed(LOCK)).key);
	await turn;
	assert.match(await s.seen("main", /gave no answer/), /outcome="stopped"/);
	assert.equal(s.got("oracle", /./), false);
});

it("is at work once the call answers, so that the asking agent can stop it at once", async (t) => {
	const s = await session(
		t,
		({ who, last }) => {
			if (who === "oracle") return new Promise<never>(() => {});
			return last.endsWith("\nGo")
				? script(
						`const { name } = await ${ASK}({ task: "Is the lock needed?" }); return await tools.pi__subagents__tools__stop({ name })`,
					)
				: "Fine.";
		},
		[slow(t)],
	);
	await s.h.ask("Go", context);
	await s.archived(LOCK);
	await s.h.ask("Anything new?", context);
	assert.equal(s.got("main", /gave no answer|report on/), false);
});
