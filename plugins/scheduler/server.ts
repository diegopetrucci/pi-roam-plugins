// The schedule kind on the server: its store, the loop that runs what is due, and what a schedule is for a caller.
import { defineFacet, epochNow, invalid, NO_TIME, until } from "@earendil-works/pi-roam/v1";
import { ServerRuntime, thingServer, WorkspaceKindOf } from "@earendil-works/pi-roam/v1/server";
import { SessionWorkspace } from "@earendil-works/pi-roam/v1/sessions";
import { EVERY_DAY, type LastRun, type Plan, ScheduleKind } from "./contract.ts";
import { messages } from "./messages.ts";
import { knownTimeZone } from "./next-run.ts";
import { run, serveRunner } from "./run.ts";
import { ScheduleStore, serveStore } from "./store.ts";

/** What a schedule whose row is gone shows, while its holders learn that it was deleted. */
const GONE: Plan = { prompt: "-", time: "00:00", days: EVERY_DAY, timeZone: "UTC", enabled: false };

function checkTimeZone(timeZone: string | undefined): void {
	if (timeZone === undefined || knownTimeZone(timeZone)) return;
	throw invalid("args", `scheduler: unknown time zone ${timeZone}; use an IANA name such as Europe/Rome`, {
		message: messages.message("badTimeZone"),
	});
}

export default defineFacet((host) => {
	serveStore(host);
	serveRunner(host);
	thingServer(host, ScheduleKind, {
		implement: ({ thing, self }) => {
			const store = self.get(ScheduleStore, {});
			const runtime = self.registry(ServerRuntime);
			const row = self.liveQuery(store.rows.one, { schedule: thing }, { first: 1 });
			return {
				plan: () => self.derive([row], ([{ rows }]) => rows[0]?.plan ?? GONE),
				next: () => self.derive([row], ([{ rows }]) => rows[0]?.nextAt ?? NO_TIME),
				last: () =>
					self.derive([row], ([{ rows }]): LastRun | null => {
						const now = rows[0];
						return now === undefined || now.lastAt === NO_TIME
							? null
							: { at: now.lastAt, problem: now.lastProblem };
					}),
				change: async (change, ctx) => {
					checkTimeZone(change.timeZone);
					return store.change({ schedule: thing, change }, ctx);
				},
				runNow: async (ctx) => {
					const now = (await store.rows.one.page({ schedule: thing }, 1, ctx)).items[0];
					if (now !== undefined) await run(runtime.value.host, now, epochNow(), ctx);
					return null;
				},
			};
		},
		making: async ({ thing, workspace, input }, ctx) => {
			const { kind } = await ctx.get(WorkspaceKindOf, { workspace });
			if ((await until(kind, () => true, ctx)) !== SessionWorkspace.name) {
				throw invalid("args", "scheduler: a schedule lives in a session", {
					message: messages.message("needsSession"),
				});
			}
			checkTimeZone(input.timeZone);
			const plan: Plan = {
				prompt: input.prompt,
				time: input.time,
				days: input.days ?? EVERY_DAY,
				timeZone: input.timeZone ?? Temporal.Now.timeZoneId(),
				enabled: input.enabled ?? true,
			};
			await (await ctx.get(ScheduleStore, {})).add({ schedule: thing, workspace, plan }, ctx);
		},
		deleted: async (thing, ctx) => {
			await (await ctx.get(ScheduleStore, {})).clear({ schedule: thing }, ctx);
		},
	});
});
