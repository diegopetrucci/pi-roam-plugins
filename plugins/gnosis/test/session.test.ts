// The plugin in a real session: what the model gets, and what its scripts and a flipped switch do.
import assert from "node:assert/strict";
import { join } from "node:path";
import { afterEach, beforeEach, it } from "node:test";
import { fileURLToPath } from "node:url";
import { type Ctx, BACKGROUND_CONTEXT as context, type PiRoamPrincipal, until } from "@earendil-works/pi-roam/v1";
import { ThisDevice } from "@earendil-works/pi-roam/v1/environments";
import type { Location } from "@earendil-works/pi-roam/v1/harness";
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
import { CodingToolsKind } from "@earendil-works/pi-roam/v1/tools";
import { fauxAssistantMessage, fauxText, fauxToolCall } from "@earendil-works/pi-roam/v1/worker";
import { GnosisKind } from "../contract.ts";
import { places } from "./places.ts";

const ROOT = fileURLToPath(new URL("../", import.meta.url));
/** Pi Roam's own plugins that give the session its folder and the coding tools. */
const MACHINES = ["environments", "tools"].map((name) =>
	fileURLToPath(new URL(`../../../node_modules/@earendil-works/pi-roam/plugins/${name}`, import.meta.url)),
);
const { PATH } = process.env;

let at: ReturnType<typeof places>;
let t: TestServer;
let h: TestHarness;
const asServer = <T>(fn: (ctx: Ctx<PiRoamPrincipal>) => Promise<T>) => t.host.root(fn, context);

beforeEach(async () => {
	at = places();
	const folder = at.folder("project", { ".git/": "", ".gnosis/entries.jsonl": "" });
	// The session's machine is this one, with this process's PATH.
	process.env.PATH = at.paths.gn;
	t = await testServer({ plugins: [ROOT, TEST_MODEL_PROVIDER] }, context);
	const machine = await asServer(async (ctx) =>
		until((await ctx.get(OneThing, { kind: ThisDevice.name })).thing, (id) => id !== "", within("this device", ctx)),
	);
	// Cast: ids as the server knows them.
	const location = { machine, folder } as Location;
	h = await testHarness(t, { plugins: [ROOT, ...MACHINES], location }, context);
});
afterEach(async () => {
	try {
		await h?.close(context);
	} finally {
		await t?.close(context);
		process.env.PATH = PATH;
		at.remove();
	}
});

/** Has the agent run `code` and answers what the script gave. */
async function script(code: string): Promise<string> {
	h.respond([
		fauxAssistantMessage([fauxToolCall("codemode", { code })], { stopReason: "toolUse" }),
		fauxAssistantMessage([fauxText("Done.")]),
	]);
	assert.equal((await h.ask("Go on.", context)).status, "done");
	return h.results().at(-1)!.text;
}

it("tells the agent of the entries, runs its tools and follows the switches", async () => {
	const said = await script(
		'const { guidance } = await tools.gnosis__tools__help({ topic: "plan" }); const { output } = await tools.gnosis__tools__search({ query: "token" }); ' +
			'return [guidance, output, await tools.gnosis__tools__write({ topics: ["token-store"], text: "`a` $(b)" })];',
	);
	assert.match(said, /gnosis plan — doctrine/);
	assert.match(said, /Rejected Redis/);
	assert.match(said, /kmnpqr/);
	assert.ok(said.includes(join(at.root, "project/.gnosis/entries.jsonl")), said);
	assert.match(h.sections().get("gnosis") ?? "", /^<gnosis>\nAt the start of any task, run `gn help plan`/);
	assert.match(h.sections().get("gnosis") ?? "", /tools\.gnosis__tools__write/);
	assert.match(h.sections().get("codemode") ?? "", /gnosis__tools: A project's recorded decisions/);

	const me = await owner(t, context);
	const by = { kind: "person", person: me.person } as const;
	const make = async (Kind: typeof GnosisKind, input: object) => {
		const { thing } = await asServer(async (ctx) =>
			// Cast: each kind's own input.
			makeThing(await ctx.get(Things, {}), Kind, { workspace: h.workspace, name: "Off", input, by } as never, ctx),
		);
		await h.held(thing, () => true, context);
	};
	// Cast: a kind of switches too.
	await make(CodingToolsKind as never, { disabled: ["write"] });
	assert.match(
		await script('return await tools.gnosis__tools__rm({ ids: ["bcdfgh"] })'),
		/`write` is switched off here/,
	);
	assert.match(h.sections().get("gnosis") ?? "", /You can't record or change entries/);

	await make(GnosisKind, { disabled: ["help", "search"] });
	assert.match(
		await script('return await tools.gnosis__tools__search({ query: "token" })'),
		/gnosis__tools__search/,
		"the tool is gone",
	);
	assert.equal(h.sections().get("gnosis"), undefined);
});
