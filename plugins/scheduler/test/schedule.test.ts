// A schedule in a real session, its worker a process of its own and its model a script: a due run reaches the agent
// once, a run now, one that fails, a schedule that is off, and what a make refuses.
import assert from "node:assert/strict";
import { afterEach, beforeEach, describe, it, mock } from "node:test";
import { fileURLToPath } from "node:url";
import {
	type Ctx,
	BACKGROUND_CONTEXT as context,
	NO_TIME,
	type PiRoamPrincipal,
	type Reference,
	sessionOf,
	until,
	Workspace,
	type WorkspaceId,
} from "@earendil-works/pi-roam/v1";
import { makeWorkspace, Things } from "@earendil-works/pi-roam/v1/server";
import { SessionControl, SessionWorkspace } from "@earendil-works/pi-roam/v1/sessions";
import {
	ids,
	owner,
	type PagePerson,
	refused,
	TEST_MODEL_PROVIDER,
	type TestServer,
	testModelProvider,
	testServer,
	within,
} from "@earendil-works/pi-roam/v1/testing";
import { EVERY_DAY, type NewPlan, type ScheduleId, ScheduleKind } from "../contract.ts";
import { nextRun } from "../next-run.ts";
import { schedulerPlugin } from "../plugin.ts";

const ROOT = fileURLToPath(new URL("../", import.meta.url));
const DAY = 24 * 60 * 60 * 1000;
const PLAN: NewPlan = { prompt: "Water the plants.", time: "08:30", timeZone: "Europe/Rome" };

let t: TestServer;
let me: PagePerson;
let pi: WorkspaceId;
let session: WorkspaceId;
beforeEach(async () => {
	t = await testServer({ plugins: [ROOT, TEST_MODEL_PROVIDER] }, context);
	me = await owner(t, context);
	pi = await asServer(async (ctx) => (await ctx.get(Things, {})).pi({}, ctx));
	const provider = await testModelProvider(t, { workspace: pi, by: me, script: ["Watered."] }, context);
	const model = { provider, model: ids.model("faux-1"), thinking: "off" } as const;
	const by = { kind: "person", person: me.person } as const;
	const made = await asServer(async (ctx) =>
		makeWorkspace(
			await ctx.get(Things, {}),
			SessionWorkspace,
			{ workspace: pi, name: "Garden", input: { model }, by },
			ctx,
		),
	);
	session = made.workspace;
});
afterEach(async () => {
	mock.timers.reset();
	await t?.close(context);
});

const asServer = <T>(fn: (ctx: Ctx<PiRoamPrincipal>) => Promise<T>) => t.host.root(fn, context);
const asMe = <T>(fn: (ctx: Ctx<PiRoamPrincipal>) => Promise<T>) => t.host.root(fn, context, { principal: me });

const make = (input: NewPlan, workspace = session) =>
	asMe(async (ctx) => {
		const here = await ctx.get(Workspace, { workspace });
		await until(here.state, () => here.makeThing !== undefined, within("Make", ctx));
		const made = await here.makeThing!({ kind: ScheduleKind.name, name: "Morning", input }, ctx);
		return made.thing as ScheduleId;
	});

const holding = <T>(
	thing: ScheduleId,
	fn: (ref: Reference<typeof ScheduleKind.contract>, ctx: Ctx<PiRoamPrincipal>) => Promise<T>,
) => asMe(async (ctx) => fn(await ctx.get(ScheduleKind.contract, { workspace: session, thing }), ctx));

/** Makes a schedule days ago, just before its time, so that it is overdue once the clock is right again. */
async function makeOverdue(input: NewPlan): Promise<ScheduleId> {
	const due = nextRun({ ...input, days: EVERY_DAY, timeZone: "Europe/Rome" }, ids.epochMs(Date.now() - 3 * DAY));
	mock.timers.enable({ apis: ["Date"], now: due - 200 });
	try {
		return await make(input);
	} finally {
		mock.timers.reset();
	}
}

/** The agent's answers once it finished `count` or more, each with who asked. */
const answers = (count: number) =>
	asServer(async (ctx) => {
		const control = await ctx.get(SessionControl, { session: sessionOf(session) });
		for (;;) {
			// `answer` is a read, not a member to follow: asked again until the case's timeout.
			const { state, answers } = await control.answer({ entries: 50 }, ctx);
			if (state === "idle" && answers.length >= count) return answers;
			await new Promise((resolve) => setTimeout(resolve, 50));
		}
	});

const AUTHOR = { kind: "plugin", plugin: schedulerPlugin.name, name: "Morning" };

describe("a due schedule", () => {
	it("sends its prompt once, as the schedule, and plans the next run", async () => {
		const schedule = await makeOverdue(PLAN);
		await holding(schedule, async (ref, ctx) => {
			const last = await until(ref.last!, (run) => run !== null, within("the run", ctx));
			assert.equal(last!.problem, "");
			// More than a day was missed: one run, then the next planned time.
			await until(ref.next!, (at) => at > Date.now(), within("the next run", ctx));
		});
		assert.deepEqual(
			(await answers(1)).map(({ text, author }) => ({ text, author })),
			[{ text: "Watered.", author: AUTHOR }],
		);
	});

	it("isn't sent while it is off, and is planned from now once it is on", async () => {
		const schedule = await makeOverdue({ ...PLAN, enabled: false });
		await holding(schedule, async (ref, ctx) => {
			assert.equal(await until(ref.next!, () => true, ctx), NO_TIME);
			await ref.change!({ enabled: true }, ctx);
			assert.ok((await until(ref.next!, (at) => at !== NO_TIME, within("a plan", ctx))) > Date.now());
			assert.equal(await until(ref.last!, () => true, ctx), null);
		});
	});
});

describe("a person", () => {
	it("runs a schedule now, its next run unchanged", async () => {
		const schedule = await make(PLAN);
		await holding(schedule, async (ref, ctx) => {
			const next = await until(ref.next!, (at) => at > 0, ctx);
			await ref.runNow!(ctx);
			assert.equal((await until(ref.last!, (run) => run !== null, within("the run", ctx)))!.problem, "");
			assert.equal(ref.next!.value, next);
		});
		assert.deepEqual((await answers(1))[0]!.author, AUTHOR);
	});

	it("sees why a run failed: the agent may not read the schedule", async () => {
		const schedule = await make(PLAN);
		await asMe(async (ctx) => {
			const here = await ctx.get(Workspace, { workspace: session });
			const party = { kind: "agent", session: sessionOf(session) } as const;
			await here.setRole!({ party, role: "none", thing: schedule }, ctx);
		});
		await holding(schedule, async (ref, ctx) => {
			await ref.runNow!(ctx);
			const last = await until(ref.last!, (run) => run !== null, within("the run", ctx));
			assert.match(last!.problem, /can't read this schedule/);
		});
	});

	it("is refused an unknown time zone, and a schedule outside a session", async () => {
		await refused(make({ ...PLAN, timeZone: "Europe/Atlantis" }), "invalid", "badTimeZone");
		await refused(make(PLAN, pi), "invalid", "needsSession");
	});
});
