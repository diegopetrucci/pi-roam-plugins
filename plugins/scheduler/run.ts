// Runs schedules: sends a prompt to its session's main agent, and the loop that does so when one is due.
import {
	type Context,
	type Ctx,
	contribute,
	type EpochMs,
	epochNow,
	type FacetHost,
	type Host,
	type PiRoamPrincipal,
	type Static,
	sessionOf,
	sleep,
	until,
	uuidv7,
	type WorkspaceId,
	withAbortSignal,
	withCancel,
} from "@earendil-works/pi-roam/v1";
import { callerKey, ServerRuntime, Things } from "@earendil-works/pi-roam/v1/server";
import { SessionControl } from "@earendil-works/pi-roam/v1/sessions";
import type { ScheduleId } from "./contract.ts";
import { schedulerPlugin } from "./plugin.ts";
import { type ScheduleRow, ScheduleStore } from "./store.ts";

/** The longest wait before the clock is read again: a timer doesn't count the time a computer sleeps. */
const CLOCK_CHECK_MS = 60_000;
/** How long a session may take to accept the prompt (its worker may have to start). */
const SEND_LIMIT_MS = 120_000;

type Due = Pick<Static<typeof ScheduleRow>, "schedule" | "workspace" | "plan">;
type ServerHost = Pick<Host<PiRoamPrincipal>, "root">;
type Root = Ctx<PiRoamPrincipal>;

/**
 * Sends `due`'s prompt, for its run planned at `planned` or, without one, by hand now, and records how that went; a
 * failure is recorded, never thrown.
 */
export async function run(host: ServerHost, due: Due, planned: EpochMs | undefined, context: Context): Promise<void> {
	let problem = "";
	try {
		await host.root((root) => send(due, planned, root), withAbortSignal(AbortSignal.timeout(SEND_LIMIT_MS), context));
	} catch (error) {
		// The plugin is stopping: the run stays due, and the next start sends it.
		context.abortSignal?.throwIfAborted();
		problem = error instanceof Error ? error.message : String(error);
	}
	await host.root(
		async (root) =>
			(await root.get(ScheduleStore, {})).ran(
				{ schedule: due.schedule, ...(planned === undefined ? {} : { planned }), problem },
				root,
			),
		context,
	);
}

async function send({ schedule, workspace, plan }: Due, planned: EpochMs | undefined, root: Root): Promise<void> {
	const name = await nameIn(workspace, schedule, root);
	const due = Temporal.Instant.fromEpochMilliseconds(planned ?? epochNow()).toZonedDateTimeISO(plan.timeZone);
	await (await root.get(SessionControl, { session: sessionOf(workspace) })).send(
		{
			text: `Scheduled run, due ${due.toString({ smallestUnit: "minute" })}.\n\n${plan.prompt}`,
			author: { kind: "plugin", plugin: schedulerPlugin.name, name },
			// One per planned run, so that one sent again after a crash is taken once; each run by hand is its own.
			requestId: `${schedule}:${planned ?? uuidv7()}`,
			whenBusy: "followUp",
		},
		root,
	);
}

/** The schedule's name, read as the session's agents: refused once it left the session or they may not read it. */
async function nameIn(workspace: WorkspaceId, schedule: ScheduleId, root: Root): Promise<string> {
	const answer = await (await root.get(Things, {})).answerOf(
		{ workspace, thing: schedule, callerKey: callerKey({ kind: "worker", session: sessionOf(workspace) }) },
		root,
	);
	if (answer === null || answer.depth !== 0 || !answer.ticks.includes("read")) {
		throw new Error("the session is archived, or its agent can't read this schedule there");
	}
	return answer.name;
}

/** Runs each schedule when it is due, one at a time; one missed while the Pi was off runs once at the next start. */
export function serveRunner(host: FacetHost<PiRoamPrincipal>): void {
	contribute(host, schedulerPlugin.id("runner"), (self) => {
		const store = self.get(ScheduleStore, {});
		const runtime = self.registry(ServerRuntime);
		const planned = self.liveQuery(store.rows.planned, {}, { first: 1 });
		self.onLive(async (ctx) => {
			for (;;) {
				const first = (await until(planned, ({ rows }) => rows.length > 0, ctx)).rows[0]!;
				const moved = (context: Context) =>
					until(
						planned,
						({ rows }) => rows[0]?.schedule !== first.schedule || rows[0].nextAt !== first.nextAt,
						context,
					);
				const wait = first.nextAt - epochNow();
				if (wait <= 0) {
					await run(runtime.value.host, first, first.nextAt, ctx);
					await moved(ctx);
					continue;
				}
				const waiting = withCancel(ctx);
				try {
					await Promise.race([sleep(Math.min(wait, CLOCK_CHECK_MS), waiting.context), moved(waiting.context)]);
				} finally {
					waiting.cancel();
				}
			}
		});
	});
}
