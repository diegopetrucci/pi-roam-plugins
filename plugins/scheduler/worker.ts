// The agents' tools on schedules (`scheduler__schedule`): make, read and change.
import { agentTool, defineFacet, NO_TIME, obj, str, Workspace } from "@earendil-works/pi-roam/v1";
import { chord } from "@earendil-works/pi-roam/v1/worker";
import {
	answered,
	defineTool,
	getThingWith,
	MAKER_NOTE,
	makeAsAgents,
	type SessionObjects,
	thingTools,
} from "@earendil-works/pi-roam/v1/worker/harness";
import { CHANGE_FIELDS, NEW_FIELDS, Plan, ScheduleId, ScheduleKind } from "./contract.ts";

const SCHEDULE_FROM = `\`schedule\` from ${agentTool(Workspace.name, "things")} or a make's answer`;
const FIELDS =
	"`time` is `HH:MM` on a 24-hour clock in `timeZone` (an IANA name such as Europe/Rome); `days` are ISO weekdays, " +
	"1 (Monday) to 7 (Sunday).";

export default defineFacet((_host, self) => {
	thingTools(self, ScheduleKind, {
		description: "Schedules: prompts sent to a session's main agent at a set time on chosen weekdays.",
		tools: ({ here }) => [make(here), read(), change()],
	});
});

function make(here: SessionObjects["here"]) {
	return defineTool({
		name: "make",
		description:
			"Makes a schedule in your session that sends `prompt` to its main agent, starting a run each time. Only when a " +
			`person asked for it. ${FIELDS} Left out: every day, the server's time zone, on. Answers \`{ schedule }\`. ` +
			MAKER_NOTE,
		parameters: obj({ name: str({ min: 1, max: 200 }), ...NEW_FIELDS }),
		structuredOutputSchema: obj({ schedule: ScheduleId }),
		execute: async ({ name, ...input }, _api, context) =>
			answered({
				schedule: await chord((ctx) => makeAsAgents(here, undefined, ScheduleKind, { name, input }, ctx), context),
			}),
	});
}

/** What `read` answers: times as ISO 8601 text, `""` for none. */
const Reading = obj({ plan: Plan, next: str(), lastRun: str(), lastProblem: str() });

function read() {
	const iso = (at: number) => (at === NO_TIME ? "" : new Date(at).toISOString());
	return defineTool({
		name: "read",
		description:
			`Reads a schedule (${SCHEDULE_FROM}): its \`plan\`, its \`next\` run and \`lastRun\` (UTC; empty: none), and ` +
			"`lastProblem`, why the last run failed (empty: it was sent).",
		parameters: obj({ schedule: ScheduleId }),
		structuredOutputSchema: Reading,
		replay: "safe",
		execute: async ({ schedule }, _api, context) =>
			answered(
				await chord(async (ctx) => {
					const { plan, next, last } = await getThingWith(ScheduleKind, schedule, "read", ctx);
					return {
						plan: plan.value,
						next: iso(next.value),
						lastRun: iso(last.value?.at ?? NO_TIME),
						lastProblem: last.value?.problem ?? "",
					};
				}, context),
			),
	});
}

function change() {
	return defineTool({
		name: "change",
		description:
			`Changes a schedule (${SCHEDULE_FROM}): the fields given change, the others stay; \`enabled\` turns it on or ` +
			`off. Only when a person asked for it. ${FIELDS} Answers \`{}\`.`,
		parameters: obj({ schedule: ScheduleId, ...CHANGE_FIELDS }),
		structuredOutputSchema: obj({}),
		execute: async ({ schedule, ...fields }, _api, context) => {
			await chord(
				async (ctx) => (await getThingWith(ScheduleKind, schedule, "edit", ctx)).change(fields, ctx),
				context,
			);
			return answered({});
		},
	});
}
