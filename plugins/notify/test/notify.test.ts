// The plugin on a real server, its sessions' workers processes of their own and their model a script: what reaches an
// ntfy topic when an agent finishes, fails or is stopped, and who may change the settings.
import assert from "node:assert/strict";
import { once } from "node:events";
import { mkdir, rename, symlink, utimes, writeFile } from "node:fs/promises";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { join } from "node:path";
import { afterEach, beforeEach, describe, it } from "node:test";
import { setTimeout as pause } from "node:timers/promises";
import { fileURLToPath } from "node:url";
import {
	type Ctx,
	BACKGROUND_CONTEXT as context,
	idOf,
	type PiRoamPrincipal,
	type Reference,
	sessionOf,
	type ThingId,
	until,
	Workspace,
	type WorkspaceId,
} from "@earendil-works/pi-roam/v1";
import { PublicAddressKind } from "@earendil-works/pi-roam/v1/public-address";
import { makeWorkspace, OneThing, ServerRuntime, setRowFacts, Things } from "@earendil-works/pi-roam/v1/server";
import { SessionControl, type SessionSummary, SessionWorkspace } from "@earendil-works/pi-roam/v1/sessions";
import {
	callAnswer,
	ids,
	owner,
	type PagePerson,
	person,
	ROOT_CONVERSATION,
	refused,
	TEST_MODEL_PROVIDER,
	TEST_PLACES,
	type TestServer,
	testModelProvider,
	testServer,
	within,
} from "@earendil-works/pi-roam/v1/testing";
import { ClickedSession, SettingsKind } from "../contract.ts";
import { appFolder, CLICKED } from "../mac-app.ts";
import { notifyPlugin } from "../plugin.ts";

const ROOT = fileURLToPath(new URL("../", import.meta.url));
/** Longer than a session must stay idle before its notification. */
const QUIET_MS = 2_500;

let t: TestServer;
let me: PagePerson;
let pi: WorkspaceId;
let settings: ThingId;
let ntfy: Server;
let status: number;
let received: unknown[];

beforeEach(async () => {
	status = 200;
	received = [];
	ntfy = createServer(async (request, response) => {
		let body = "";
		for await (const chunk of request) body += chunk;
		received.push({ path: request.url, ...JSON.parse(body) });
		response.writeHead(status).end("{}");
	}).listen(0, "127.0.0.1");
	await once(ntfy, "listening");
	await start([ROOT, TEST_MODEL_PROVIDER]);
	await configure();
});
afterEach(async () => {
	await t?.close(context);
	ntfy.close();
});

async function start(plugins: string[]): Promise<void> {
	t = await testServer({ plugins }, context);
	me = await owner(t, context);
	pi = await asServer(async (ctx) => (await ctx.get(Things, {})).pi({}, ctx));
}

/** Finds the settings, made with the plugin, and has only the ntfy stand-in notified. */
async function configure(): Promise<void> {
	settings = await asServer(async (ctx) => {
		const { thing } = await ctx.get(OneThing, { kind: SettingsKind.name });
		return (await until(thing, (id) => id !== "", within("the settings", ctx))) as ThingId;
	});
	await holding(me, (ref, ctx) => ref.change!({ desktop: false, ntfy: topic() }, ctx));
}

const topic = () => `http://127.0.0.1:${(ntfy.address() as AddressInfo).port}/ntfy/pi-test`;

const asServer = <T>(fn: (ctx: Ctx<PiRoamPrincipal>) => Promise<T>) => t.host.root(fn, context);

const holding = <T>(
	principal: PagePerson,
	fn: (ref: Reference<typeof SettingsKind.contract>, ctx: Ctx<PiRoamPrincipal>) => Promise<T>,
) =>
	t.host.root(
		async (ctx) => {
			const thing = idOf(SettingsKind, { kind: SettingsKind.name, thing: settings })!;
			return fn(await ctx.get(SettingsKind.contract, { workspace: pi, thing }), ctx);
		},
		context,
		{ principal },
	);

/** A session named `name` whose model answers with `script`; without one it has no model. */
async function session(
	name: string,
	script?: string[],
	{ shared = true, workspace = pi }: { shared?: boolean; workspace?: WorkspaceId } = {},
): Promise<WorkspaceId> {
	const provider = script && (await testModelProvider(t, { workspace: pi, by: me, script }, context));
	const model = provider ? ({ provider, model: ids.model("faux-1"), thinking: "off" } as const) : null;
	const by = { kind: "person", person: me.person } as const;
	return asServer(async (ctx) => {
		const things = await ctx.get(Things, {});
		const place = { workspace, name, input: { model, shared }, by };
		return (await makeWorkspace(things, SessionWorkspace, place, ctx)).workspace;
	});
}

const control = <T>(
	workspace: WorkspaceId,
	fn: (ref: Reference<typeof SessionControl>, ctx: Ctx<PiRoamPrincipal>) => Promise<T>,
) => asServer(async (ctx) => fn(await ctx.get(SessionControl, { session: sessionOf(workspace) }), ctx));

/** The bodies received, in order. */
const messages = () => received.map((note) => (note as { message: string }).message);

const send = (workspace: WorkspaceId, requestId: string) =>
	control(workspace, (ref, ctx) =>
		ref.send({ text: "Go.", author: { kind: "plugin", plugin: notifyPlugin.name, name: "Test" }, requestId }, ctx),
	);

/** Has the lists show session `row` as working or done, whatever its agent does. */
const show = (row: WorkspaceId, working: boolean) =>
	asServer(async (ctx) => {
		const run = working ? "busy" : "idle";
		const summary = { run, busy: working ? 1 : 0, answeredAt: 0, main: ROOT_CONVERSATION };
		const facts = { row, attention: working ? "working" : "none", summary } as const;
		await setRowFacts(await ctx.get(Things, {}), SessionWorkspace, facts, ctx);
	});

async function eventually(what: string, done: () => boolean | Promise<boolean>): Promise<void> {
	const end = Date.now() + 30_000;
	while (!(await done())) {
		assert.ok(Date.now() < end, `timed out: ${what}`);
		await pause(50);
	}
}

describe("a session's agent", () => {
	it("is announced once when it has finished everything it was sent", async () => {
		const garden = await session("Garden “é”", [callAnswer("bash", { command: "sleep 1" }), "Watered."]);
		await send(garden, "1");
		await send(garden, "2");
		await eventually("the notification", () => received.length > 0);
		await pause(QUIET_MS);
		assert.deepEqual(received, [
			{
				path: "/ntfy/",
				topic: "pi-test",
				title: "Garden “é”",
				message: "Watered.",
				tags: ["white_check_mark"],
			},
		]);
	});

	it("is announced when it fails", async () => {
		await send(await session("Broken"), "1");
		await eventually("the notification", () => received.length > 0);
		const { message, tags } = received[0] as { message: string; tags: string[] };
		assert.match(message, /^Failed/);
		assert.deepEqual(tags, ["exclamation"]);
	});

	it("says what it answered in this run, never an older answer", async () => {
		const garden = await session("Garden", ["## Done\n\nWatered `roses` and [more](https://example.com).", ""]);
		await send(garden, "1");
		await eventually("the notification", () => received.length === 1);
		await send(garden, "2");
		await eventually("the second notification", () => received.length === 2);
		assert.deepEqual(messages(), ["Done: Watered roses and more.", "Ready for input"]);
	});

	it("says what it made of a subagent's report, not what either said before", async () => {
		const spawn = 'return await tools.pi__subagents__tools__spawn({ name: "gardener", task: "Water it." });';
		// Each conversation goes through the script on its own: the subagent, which may spawn none, ends at the second.
		const script = [callAnswer("codemode", { code: spawn }), "On its way.", "All watered."];
		await send(await session("Garden", script), "1");
		await eventually("the notification", () => received.length > 0);
		await pause(QUIET_MS);
		assert.deepEqual(messages(), ["All watered."]);
	});

	it("says its own answer when several finish together", async () => {
		const names = ["One", "Two", "Three"];
		const sessions = await Promise.all(names.map((name) => session(name, [`${name} is done.`])));
		await Promise.all(sessions.map((each) => send(each, "1")));
		await eventually("the notifications", () => received.length === 3);
		assert.deepEqual(messages().sort(), names.map((name) => `${name} is done.`).sort());
	});

	it("says no answer when that is turned off", async () => {
		await holding(me, (ref, ctx) => ref.change!({ answer: false }, ctx));
		await send(await session("Garden", ["Watered."]), "1");
		await eventually("the notification", () => received.length > 0);
		assert.deepEqual(messages(), ["Ready for input"]);
	});

	it("says no answer of a Private session, also an owner's", async () => {
		await send(await session("Diary", ["Dear diary."], { shared: false }), "1");
		await eventually("the notification", () => received.length === 1);
		assert.deepEqual(messages(), ["Ready for input"]);
	});

	it("isn't announced when a person stops it", async () => {
		const garden = await session("Garden", [callAnswer("bash", { command: "sleep 30" }), "Watered."]);
		await send(garden, "1");
		await pause(1_500);
		assert.deepEqual(await control(garden, (ref, ctx) => ref.stop({}, ctx)), { stopped: true });
		await pause(QUIET_MS);
		assert.deepEqual(received, []);
	});
});

/**
 * What changes while the answer is being read. The session's worker is stopped as soon as the run has ended, before the
 * notification is due, so that the read waits for it, and goes on only once the change is made.
 */
describe("an answer being read", () => {
	const stopped = new Set<number>();
	const goOn = () => {
		for (const pid of stopped) process.kill(pid, "SIGCONT");
		stopped.clear();
	};
	afterEach(goOn);

	async function during(change: (workspace: WorkspaceId) => Promise<unknown>, workspace = pi): Promise<void> {
		const garden = await session("Garden", ["Watered."], { workspace });
		await send(garden, "1");
		await eventually("the run's end", () =>
			asServer(async (ctx) => {
				const [facts] = await (await ctx.get(Things, {})).factsOf({ rows: [garden] }, ctx);
				const summary = facts?.summary as SessionSummary | null | undefined;
				return facts?.attention === "none" && (summary?.answeredAt ?? 0) > 0;
			}),
		);
		const worker = (await t.workers(context))[sessionOf(garden)];
		assert.ok(worker?.status === "running");
		process.kill(worker.pid, "SIGSTOP");
		stopped.add(worker.pid);
		await pause(1_500);
		assert.deepEqual(received, [], "the answer is still being read");
		await change(garden);
		goOn();
		await eventually("the notification", () => received.length > 0);
	}

	const makePrivate = (workspace: WorkspaceId) =>
		t.host.root(
			async (ctx) => (await ctx.get(Workspace, { workspace })).setPrivate!({ private: true }, ctx),
			context,
			{
				principal: me,
			},
		);

	it("is said when nothing changes", async () => {
		await during(async () => {});
		assert.deepEqual(messages(), ["Watered."]);
	});

	it("isn't said when that is turned off meanwhile", async () => {
		await during(() => holding(me, (ref, ctx) => ref.change!({ answer: false }, ctx)));
		assert.deepEqual(messages(), ["Ready for input"]);
	});

	it("isn't said when the session is made Private meanwhile", async () => {
		await during(makePrivate);
		assert.deepEqual(messages(), ["Ready for input"]);
	});

	it("isn't said when the place it is in is made Private meanwhile", async () => {
		await t.close(context);
		await start([ROOT, TEST_MODEL_PROVIDER, TEST_PLACES]);
		await configure();
		const by = { kind: "person", person: me.person } as const;
		const place = { kind: ids.kind("pi.test-places.place"), workspace: pi, name: "Home", input: {}, by };
		const { workspace } = await asServer(async (ctx) => (await ctx.get(Things, {})).makeWorkspace(place, ctx));
		await during(() => makePrivate(workspace), workspace);
		assert.deepEqual(messages(), ["Ready for input"]);
	});

	it("isn't said when the session works again meanwhile", async () => {
		await during((garden) => show(garden, true));
		assert.deepEqual(messages(), ["Ready for input"]);
	});

	it("isn't waited for longer than a few seconds", async () => {
		await during(() => eventually("the notification", () => received.length > 0));
		assert.deepEqual(messages(), ["Ready for input"]);
	});
});

it("follows every session that works as the plugin starts, however many", async () => {
	await t.close(context);
	await start([TEST_MODEL_PROVIDER]);
	const sessions: WorkspaceId[] = [];
	// More than a list's first page has.
	for (let n = 1; n <= 60; n++) sessions.push(await session(`Session ${n}`));
	for (const each of sessions) await show(each, true);
	await symlink(ROOT, join(t.userRoot, "notify"));
	await t.apply(context);
	await configure();
	await pause(QUIET_MS);
	await show(sessions[59]!, false);
	await eventually("the notification", () => received.length > 0);
	assert.deepEqual(
		received.map((note) => (note as { title: string }).title),
		["Session 60"],
	);
});

describe("a tap on a notification on the phone", () => {
	const hosts = async (change: { add: string[] }) => {
		await asServer(async (ctx) => {
			const { thing } = await ctx.get(OneThing, { kind: PublicAddressKind.name });
			const address = await until(thing, (id) => id !== "", within("the public address", ctx));
			const at = {
				workspace: pi,
				thing: idOf(PublicAddressKind, { kind: PublicAddressKind.name, thing: address })!,
			};
			await (await ctx.get(PublicAddressKind.contract, at)).change!(change, ctx);
		});
	};
	const links = () => received.map((note) => (note as { click?: string }).click);

	it("opens its session at Pi's public address, whatever the session is called; without one, ntfy", async () => {
		const garden = await session("https://example.com/", ["https://example.com/"]);
		await send(garden, "1");
		await eventually("the notification", () => received.length === 1);
		await hosts({ add: ["pi.example.ts.net:8443"] });
		await show(garden, true);
		await pause(QUIET_MS);
		await show(garden, false);
		await eventually("the second notification", () => received.length === 2);
		assert.deepEqual(links(), [undefined, `https://pi.example.ts.net:8443/at/w/${garden}`]);
	});
});

describe("a click on a notification on the Mac", () => {
	const clicked = async <T>(
		principal: PagePerson,
		fn: (ref: Reference<typeof ClickedSession>, ctx: Ctx<PiRoamPrincipal>) => Promise<T>,
	) => t.host.root(async (ctx) => fn(await ctx.get(ClickedSession, {}), ctx), context, { principal });

	/** Leaves `text` as the app does, whole at once, `ago` milliseconds ago. */
	const leave = async (text: string, ago = 0) => {
		const { cacheDir } = (await t.host.registry(ServerRuntime, context)).value;
		const file = join(appFolder(cacheDir), CLICKED);
		await mkdir(appFolder(cacheDir), { recursive: true });
		await writeFile(`${file}.new`, text);
		const at = new Date(Date.now() - ago);
		await utimes(`${file}.new`, at, at);
		await rename(`${file}.new`, file);
	};

	it("is told to the owner's pages, and one of them follows it", async () => {
		const garden = await session("Garden");
		await clicked(me, async (ref, ctx) => {
			await until(ref.click, () => true, ctx);
			await leave(garden);
			const click = await until(ref.click, (now) => now !== null, within("the click", ctx));
			assert.equal(click?.session, garden);
			const answers = await Promise.all([ref.take(click!, ctx), ref.take(click!, ctx)]);
			assert.deepEqual(answers.sort(), [false, true]);
			await until(ref.click, (now) => now === null, within("the click's end", ctx));
		});
	});

	it("is the last one of several, however close", async () => {
		const [garden, kitchen] = [await session("Garden"), await session("Kitchen")];
		await clicked(me, async (ref, ctx) => {
			await until(ref.click, () => true, ctx);
			for (let n = 0; n < 20; n++) await leave(garden);
			await leave(kitchen);
			await until(ref.click, (now) => now?.session === kitchen, within("the last click", ctx));
			await pause(1_000);
			const click = await until(ref.click, () => true, ctx);
			assert.equal(click?.session, kitchen);
		});
	});

	it("is dropped when it is old, from the future, or names no session", async () => {
		const garden = await session("Garden");
		await clicked(me, async (ref, ctx) => {
			await until(ref.click, () => true, ctx);
			for (const [text, ago] of [
				[garden, 60_000],
				[garden, -60_000],
				["https://example.com", 0],
				[ids.workspace("gone"), 0],
			] as const) {
				await leave(text, ago);
				await pause(1_200);
				assert.equal(await until(ref.click, () => true, ctx), null, `${text}, ${ago} ms ago`);
			}
		});
	});

	it("can't be followed once it is old", async () => {
		const garden = await session("Garden");
		await clicked(me, async (ref, ctx) => {
			await until(ref.click, () => true, ctx);
			await leave(garden, 13_000);
			const click = await until(ref.click, (now) => now !== null, within("the click", ctx));
			await pause(2_500);
			assert.equal(await ref.take(click!, ctx), false);
		});
	});

	it("isn't told to anyone else", async () => {
		const ann = await person(t, { name: "Ann", in: [pi], role: "admin" }, context);
		await assert.rejects(clicked(ann, async (ref, ctx) => void (await until(ref.click, () => true, ctx))));
	});
});

describe("the settings", () => {
	it("send a test, and say what went wrong", async () => {
		assert.deepEqual(await holding(me, (ref, ctx) => ref.test!({}, ctx)), []);
		status = 403;
		assert.deepEqual(await holding(me, (ref, ctx) => ref.test!({}, ctx)), ["ntfy answered 403"]);
		assert.equal(received.length, 2);
	});

	it("refuse what isn't an ntfy topic", async () => {
		await refused(
			holding(me, (ref, ctx) => ref.change!({ ntfy: "my-topic" }, ctx)),
			"invalid",
			"badTopic",
		);
	});

	it("are an Admin's: an Editor doesn't even read them", async () => {
		const ann = await person(t, { name: "Ann", in: [pi], role: "editor" }, context);
		await assert.rejects(
			holding(ann, async (ref, ctx) => {
				if (ref.settings === undefined) throw new Error("not given");
				await until(ref.settings, () => true, ctx);
			}),
		);
	});
});
