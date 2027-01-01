// The cap in a real session, on scripted models with windows of 1,000,000 and 200,000 tokens (`large-models`).
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, it } from "node:test";
import { fileURLToPath } from "node:url";
import {
	type Ctx,
	BACKGROUND_CONTEXT as context,
	idOf,
	type KindName,
	type PiRoamPrincipal,
	type ThingId,
	until,
} from "@earendil-works/pi-roam/v1";
import { conversationKey } from "@earendil-works/pi-roam/v1/harness";
import type { ModelId } from "@earendil-works/pi-roam/v1/providers";
import { makeThing, OneThing, Things } from "@earendil-works/pi-roam/v1/server";
import {
	owner,
	TEST_MODEL_PROVIDER,
	type TestHarness,
	type TestServer,
	testHarness,
	testServer,
	within,
} from "@earendil-works/pi-roam/v1/testing";
import { ROOT_CONVERSATION_ID } from "@earendil-works/pi-roam/v1/worker";
import { HarnessSettings, SessionSettings } from "@earendil-works/pi-roam/v1/worker/harness";
import { LargeKind, WINDOWS } from "../../../test/large-models/contract.ts";
import { type CapChange, CapKind } from "../contract.ts";

const ROOT = fileURLToPath(new URL("../", import.meta.url));
const LARGE = fileURLToPath(new URL("../../../test/large-models", import.meta.url));
const PI = fileURLToPath(new URL("../../../node_modules/@earendil-works/pi-roam/plugins/", import.meta.url));

type Request = {
	readonly summary: boolean;
	readonly model: string;
	readonly window: number;
	readonly tokens: number;
	readonly last: string;
};

let folder: string;
let t: TestServer;
let h: TestHarness;
const asServer = <T>(fn: (ctx: Ctx<PiRoamPrincipal>) => Promise<T>) => t.host.root(fn, context);

beforeEach(async () => {
	folder = mkdtempSync(join(tmpdir(), "context-cap-"));
	process.env.LARGE_MODELS_LOG = join(folder, "requests");
	t = await testServer({ plugins: [ROOT, LARGE, TEST_MODEL_PROVIDER] }, context);
	await use("huge", { start: true });
});
afterEach(async () => {
	try {
		await h?.close(context);
	} finally {
		await t?.close(context);
		delete process.env.LARGE_MODELS_LOG;
		rmSync(folder, { recursive: true, force: true });
	}
});

/** The thing of `Kind` made with its plugin. */
const seeded = (Kind: { readonly name: KindName }) =>
	asServer(async (ctx) =>
		until((await ctx.get(OneThing, { kind: Kind.name })).thing, (id) => id !== "", within(Kind.name, ctx)),
	);

/** Puts the session's agent on `model`, in a new session with `start`. */
async function use(model: keyof typeof WINDOWS, { start = false } = {}) {
	if (start)
		h = await testHarness(
			t,
			{
				plugins: [ROOT, LARGE, ...["providers", "subagents", "mentions"].map((name) => join(PI, name))],
				settings: "agent thing",
			},
			context,
		);
	const { objects } = await h.harness(context);
	// Cast: ids as the server knows them.
	const choice = { provider: (await seeded(LargeKind)) as never, model: model as ModelId, thinking: "off" as const };
	const conversation = conversationKey(ROOT_CONVERSATION_ID);
	await objects!.agent.setModel!({ conversation, model: choice }, context);
	await until(
		await h.host.registry(SessionSettings, context),
		(now) => now?.known === true && now.conversations.get(conversation)?.model?.model === model,
		within(`the model ${model}`, context),
	);
}

/** Changes the cap in Global, and waits until the session has it. */
async function change(fields: CapChange) {
	const thing = (await seeded(CapKind)) as ThingId;
	await asServer(async (ctx) => {
		const workspace = await (await ctx.get(Things, {})).pi({}, ctx);
		const held = await ctx.get(CapKind.contract, { workspace, thing: idOf(CapKind, { kind: CapKind.name, thing })! });
		await held.change!(fields, ctx);
	});
	await applies(fields.enabled === false ? undefined : (fields.limit ?? 350_000));
}

/** Waits until the session's threshold for the huge model is that of `limit` (none: its own). */
async function applies(limit: number | undefined) {
	const wanted = limit === undefined ? undefined : WINDOWS.huge - limit + 16_384;
	await until(
		await h.host.registry(HarnessSettings, context),
		({ compaction }) =>
			Object.entries(compaction?.modelOverrides ?? {}).find(([model]) => model.endsWith("/huge"))?.[1]
				.reserveTokens === wanted,
		within(`a limit of ${limit}`, context),
	);
}

/** Sends `text` and answers the requests it took. */
async function ask(text: string): Promise<Request[]> {
	const file = process.env.LARGE_MODELS_LOG!;
	writeFileSync(file, "");
	const { status, ...rest } = await h.ask(text, context);
	assert.equal(status, "done", JSON.stringify([rest, h.errors, readFileSync(file, "utf8")]));
	return readFileSync(file, "utf8")
		.split("\n")
		.slice(0, -1)
		.map((line) => JSON.parse(line));
}
const summaries = (requests: readonly Request[]) => requests.filter(({ summary }) => summary);

it("compacts a conversation far above the limit once, and leaves it alone with the cap off", async () => {
	await change({ enabled: false });
	for (let round = 0; round < 4; round++) assert.deepEqual(summaries(await ask("say 200000")), [], "no cap");

	await change({ enabled: true });
	const [summary, answer, ...more] = await ask("hello");
	assert.deepEqual(more, [], "one compaction, one answer");
	assert.ok(summary!.summary && summary!.tokens > 500_000, JSON.stringify(summary));
	assert.equal(summary!.window, WINDOWS.huge, "the window is the model's own");
	assert.ok(!answer!.summary && answer!.tokens < 350_000, JSON.stringify(answer));
	assert.deepEqual(summaries(await ask("hello again")), [], "no second one");

	await change({ enabled: false });
	for (let round = 0; round < 3; round++) assert.deepEqual(summaries(await ask("say 200000")), [], "no cap again");
	assert.deepEqual(h.errors, []);
});

it("applies from a worker's first request, and nearest first", async () => {
	await change({ enabled: false });
	for (let round = 0; round < 3; round++) await ask("say 130000");
	await change({ enabled: true, limit: 500_000 });
	assert.deepEqual(summaries(await ask("hello")), [], "390,000 are well below 500,000");

	const me = await owner(t, context);
	await asServer(async (ctx) =>
		makeThing(
			await ctx.get(Things, {}),
			CapKind,
			{
				workspace: h.workspace,
				name: "Lower",
				input: { limit: 300_000 },
				by: { kind: "person", person: me.person },
			},
			ctx,
		),
	);
	await applies(300_000);
	await h.restart(context);
	assert.equal(summaries(await ask("hello")).length, 1);
});

it("applies to subagents", async () => {
	const requests = await ask(
		"run const { spawn, send } = { spawn: tools.pi__subagents__tools__spawn, send: tools.pi__subagents__tools__send }; " +
			'await spawn({ name: "helper", task: "say 200000", wait: true }); ' +
			'for (const message of ["say 200000", "hello", "hello"]) await send({ to: "helper", message, wait: true });',
	);
	assert.equal(requests.length, 7, JSON.stringify([requests, h.errors]));
	assert.deepEqual(
		requests.map(({ summary }) => summary),
		[false, false, false, true, false, false, false],
		"the subagent's third request is compacted first",
	);
});

it("leaves a model with a smaller window to Pi", async () => {
	await use("small");
	await ask("say 100000");
	assert.deepEqual(summaries(await ask("hello")), []);
	const settings = (await h.host.registry(HarnessSettings, context)).value;
	assert.deepEqual(
		Object.keys(settings.compaction?.modelOverrides ?? {}).map((model) => model.split("/")[1]),
		["huge"],
	);
});
