// What the schedule's page test does in the test's own process: changes a schedule as someone else would.
import { BACKGROUND_CONTEXT as context, type WorkspaceId } from "@earendil-works/pi-roam/v1";
import { caseServer } from "@earendil-works/pi-roam/v1/testing";
import { type PlanChange, type ScheduleId, ScheduleKind } from "../contract.ts";

export type Where = { readonly workspace: WorkspaceId; readonly thing: ScheduleId };

export async function changePlan(where: Where, change: PlanChange): Promise<void> {
	await caseServer().host.root(
		async (ctx) => (await ctx.get(ScheduleKind.contract, where)).change!(change, ctx),
		context,
	);
}
