// The schedules' rows, keyed by the thing. Server code of this plugin only: it checks no caller.
import {
	EpochMs,
	epochNow,
	eq,
	type FacetHost,
	gt,
	json,
	method,
	NO_TIME,
	obj,
	opt,
	type PiRoamPrincipal,
	queries,
	query,
	str,
	WorkspaceId,
} from "@earendil-works/pi-roam/v1";
import { Plan, PlanChange, ScheduleId } from "./contract.ts";
import { nextRun } from "./next-run.ts";
import { schedulerPlugin } from "./plugin.ts";

/** A schedule: the session it lives in (`workspace`), its plan, when it runs next (`NO_TIME`: off) and its last run (`lastAt` `NO_TIME`: none). */
export const ScheduleRow = obj({
	schedule: ScheduleId,
	workspace: WorkspaceId,
	plan: Plan,
	nextAt: EpochMs,
	lastAt: EpochMs,
	lastProblem: str(),
});

export const ScheduleStore = schedulerPlugin.local("store", {
	version: 1,
	params: {},
	members: {
		rows: queries(ScheduleRow, {
			one: obj({ schedule: ScheduleId }),
			/** The schedules that are on, the next to run first. */
			planned: obj({}),
		}),
		add: method(obj({ schedule: ScheduleId, workspace: WorkspaceId, plan: Plan })),
		/** Changes the plan and plans the next run from now. */
		change: method(obj({ schedule: ScheduleId, change: PlanChange })),
		/**
		 * Records a run tried now. A planned one, due at `planned`, also moves the schedule on, unless a change already did;
		 * one started by hand has none.
		 */
		ran: method(obj({ schedule: ScheduleId, planned: opt(EpochMs), problem: str() })),
		/** Safe to repeat. */
		clear: method(obj({ schedule: ScheduleId })),
	},
});

const Rows = schedulerPlugin.table("rows", {
	version: 1,
	columns: {
		schedule: ScheduleId,
		workspace: WorkspaceId,
		plan: json(Plan, { version: 1 }),
		nextAt: EpochMs,
		lastAt: EpochMs,
		lastProblem: str(),
	},
	key: ["schedule"],
	indexes: { by_next: ["nextAt", "schedule"] },
});

const nextOf = (plan: Plan, after: EpochMs = epochNow()): EpochMs => (plan.enabled ? nextRun(plan, after) : NO_TIME);

/** `plan` with each of its days once, in order. */
const tidy = (plan: Plan): Plan => ({ ...plan, days: [...new Set(plan.days)].sort((a, b) => a - b) });

export function serveStore(host: FacetHost<PiRoamPrincipal>): void {
	host.serve(ScheduleStore, (_params, self) => {
		const rows = self.table(Rows);
		return {
			rows: self.queries(
				rows,
				{ map: (row) => row, reads: ["schedule", "workspace", "plan", "nextAt", "lastAt", "lastProblem"] },
				{
					one: ({ schedule }: { schedule: ScheduleId }) => query(Rows).where((row) => eq(row.schedule, schedule)),
					// Index `by_next`.
					planned: (_args: Record<never, never>) =>
						query(Rows)
							.where((row) => gt<number>(row.nextAt, NO_TIME))
							.orderBy((row) => row.nextAt, "asc")
							.orderBy((row) => row.schedule, "asc"),
				},
			),
			add: ({ schedule, workspace, plan }, ctx) =>
				self.tx(async (tx) => {
					const kept = tidy(plan);
					tx.put(rows, {
						schedule,
						workspace,
						plan: kept,
						nextAt: nextOf(kept),
						lastAt: NO_TIME,
						lastProblem: "",
					});
					return null;
				}, ctx),
			change: ({ schedule, change }, ctx) =>
				self.tx(async (tx) => {
					const row = await tx.get(rows, { schedule });
					if (row === undefined) return null;
					const plan = tidy({ ...row.plan, ...change });
					tx.update(rows, { schedule }, { plan, nextAt: nextOf(plan) });
					return null;
				}, ctx),
			ran: ({ schedule, planned, problem }, ctx) =>
				self.tx(async (tx) => {
					const row = await tx.get(rows, { schedule });
					// Deleted while it ran.
					if (row === undefined) return null;
					const now = epochNow();
					// Always past `planned`, also when the computer's clock was set back during the run: planned again, the
					// same time would never count as moved on, and the runner would wait for that forever.
					const nextAt = row.nextAt === planned ? nextOf(row.plan, now > planned ? now : planned) : row.nextAt;
					tx.update(rows, { schedule }, { nextAt, lastAt: now, lastProblem: problem });
					return null;
				}, ctx),
			clear: ({ schedule }, ctx) =>
				self.tx(async (tx) => {
					tx.delete(rows, { schedule });
					return null;
				}, ctx),
		};
	});
}
