// How an adviser is started, reports and ends, on a session's worker with a model the test answers for. Oracle and
// Developer stand for the four plugins, which share all of this.
import assert from "node:assert/strict";
import { mkdtempSync, realpathSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { it, type TestContext } from "node:test";
import { fileURLToPath } from "node:url";
import { type Context, BACKGROUND_CONTEXT as context, until } from "@earendil-works/pi-roam/v1";
import { Machines } from "@earendil-works/pi-roam/v1/environments";
import { conversationId, conversationKey } from "@earendil-works/pi-roam/v1/harness";
import { Things } from "@earendil-works/pi-roam/v1/server";
import { TEST_MODEL_PROVIDER, testHarness, testServer, within } from "@earendil-works/pi-roam/v1/testing";
import {
	type AssistantMessage,
	type ConversationId,
	fauxAssistantMessage,
	fauxToolCall,
	LiveDoc,
} from "@earendil-works/pi-roam/v1/worker";
import { SessionSettings } from "@earendil-works/pi-roam/v1/worker/harness";
import { stopConversation } from "@earendil-works/pi-roam/v1/worker/sessions";

const root = (plugin: string) => fileURLToPath(new URL(`../../../plugins/${plugin}/`, import.meta.url));

type Message = { readonly role: string; readonly content: unknown };
/** One request of the model: who makes it, and what it was told last. */
type Request = {
	readonly who: "main" | "oracle" | "developer" | string;
	readonly last: string;
	readonly all: string;
};
type Reply = AssistantMessage | string;
const script = (code: string) =>
	fauxAssistantMessage([fauxToolCall("codemode", { code })], { stopReason: "toolUse" });

const text = (value: unknown): string =>
	typeof value === "string"
		? value
		: Array.isArray(value)
			? value.map((part) => (part as { text?: string }).text ?? "").join("\n")
			: "";

/** A session whose model answers each request with what `answer` says. */
async function session(
	t: TestContext,
	answer: (request: Request) => Reply | Promise<Reply>,
	plugins: readonly string[] = [root("oracle"), root("developer")],
) {
	const folder = realpathSync(mkdtempSync(join(tmpdir(), "consultation-")));
	const server = await testServer({ plugins: [...plugins, TEST_MODEL_PROVIDER] }, context);
	const location = await server.host.root(async (ctx) => {
		const pi = await (await ctx.get(Things, {})).pi({}, ctx);
		const machines = await (await ctx.get(Machines, { workspace: pi })).machines.watch(ctx);
		await machines.stop();
		return { machine: machines.value.rows[0]!.machine, folder };
	}, context);
	const h = await testHarness(server, { plugins, settings: "agent thing", location }, context);
	t.after(async () => {
		await h.close(context);
		await server.close(context);
		rmSync(folder, { recursive: true, force: true });
	});
	const asked: Request[] = [];
	const step = async (transcript: { readonly messages?: readonly Message[] }) => {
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
		const reply = await answer(request);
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
		folder,
		/** The requests of `who`, once there are `count`. */
		requests: async (who: string, count: number) => {
			const end = Date.now() + 30_000;
			for (;;) {
				const own = asked.filter((each) => each.who === who);
				if (own.length >= count) return own;
				if (Date.now() > end)
					throw new Error(`${who} asked ${own.length} times: ${JSON.stringify(asked.map((a) => [a.who, a.last]))}`);
				await new Promise((resolve) => setTimeout(resolve, 20));
			}
		},
		subagent: async (name: string) => {
			const found = [...(await settings()).conversations].find(([, each]) => each.name === name);
			assert(found, `no subagent ${name}`);
			return { key: found[0], ...found[1] };
		},
		archived: async (name: string) =>
			until(
				await h.host.registry(SessionSettings, context),
				(now) =>
					now?.known === true &&
					[...now.conversations.values()].some((each) => each.name === name && each.archived === true),
				within(`${name} put away`, context),
			),
		stop: async (key: ReturnType<typeof conversationKey>) =>
			stopConversation(await h.harness(context), key, context),
	};
}

/** Resolved from outside. */
function gate() {
	let open = () => {};
	const opened = new Promise<void>((resolve) => {
		open = resolve;
	});
	return { opened, open };
}

it("answers at once and reports later, while the asking agent goes on", async (t) => {
	const thinking = gate();
	const s = await session(t, async ({ who, last }) => {
		if (who === "oracle") {
			await thinking.opened;
			return "Yes, it is needed.";
		}
		if (last.includes("Go")) return script('return await tools.oracle__tools__ask({ task: "Is the lock needed?" })');
		return last.includes("report on") ? "Thanks." : "I asked.";
	});
	assert.equal((await s.h.ask("Go", context)).status, "done");
	const [, afterCall] = await s.requests("main", 2);
	console.log(afterCall!.last);
	const oracle = await s.subagent("Oracle: Is the lock needed?");
	assert.equal((await s.h.ask("Are you there?", context)).status, "done", "it answers while the oracle thinks");
	thinking.open();
	const reported = (await s.requests("main", 4)).at(-1)!;
	console.log(reported.last);
	await s.archived("Oracle: Is the lock needed?");
	const [first] = await s.requests("oracle", 1);
	console.log(first!.last);
	void oracle;
});
