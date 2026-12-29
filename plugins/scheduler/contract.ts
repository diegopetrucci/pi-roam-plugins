// The schedule kind (`scheduler.schedule`): a prompt sent to the main agent of the session it lives in, at a time of day
// on chosen weekdays. Data only: every facet imports it.
import {
	arr,
	bool,
	EpochMs,
	editor,
	type IdOf,
	int,
	method,
	nul,
	obj,
	opt,
	type Static,
	str,
	union,
	viewer,
} from "@earendil-works/pi-roam/v1";
import { messages } from "./messages.ts";
import { schedulerPlugin } from "./plugin.ts";

/** A schedule's one view. */
export const ScheduleView = schedulerPlugin.view("schedule");

/** Every weekday, Monday (1) to Sunday (7), as ISO 8601 numbers them. */
export const EVERY_DAY: number[] = [1, 2, 3, 4, 5, 6, 7];

/** A plan's fields. */
const FIELDS = {
	prompt: str({ min: 1, max: 20_000 }),
	/** A time of day, `HH:MM` on a 24-hour clock. */
	time: str({ pattern: "^([01][0-9]|2[0-3]):[0-5][0-9]$" }),
	days: arr(int({ min: 1, max: 7 }), { min: 1, max: 7 }),
	/** An IANA time zone name; the server checks that it knows it. */
	timeZone: str({ min: 1, max: 100 }),
	enabled: bool(),
};

/** What a schedule sends and when. */
export const Plan = obj(FIELDS);
export type Plan = Static<typeof Plan>;

/** The parts of a plan to change; the others stay. */
export const CHANGE_FIELDS = {
	prompt: opt(FIELDS.prompt),
	time: opt(FIELDS.time),
	days: opt(FIELDS.days),
	timeZone: opt(FIELDS.timeZone),
	enabled: opt(FIELDS.enabled),
};
export const PlanChange = obj(CHANGE_FIELDS);
export type PlanChange = Static<typeof PlanChange>;

/** What a make gives. Left out: every day, the server's time zone, on. */
export const NEW_FIELDS = { ...CHANGE_FIELDS, prompt: FIELDS.prompt, time: FIELDS.time };
export const NewPlan = obj(NEW_FIELDS);
export type NewPlan = Static<typeof NewPlan>;

/** The last run: when it was tried, and why it failed (`""`: the prompt was sent). */
export const LastRun = obj({ at: EpochMs, problem: str() });
export type LastRun = Static<typeof LastRun>;

export const ScheduleKind = schedulerPlugin.thing("schedule", {
	version: 1,
	make: { atLeast: editor },
	state: {
		plan: Plan,
		/** When it runs next; `NO_TIME` while it is off. */
		next: EpochMs,
		last: union([LastRun, nul()]),
	},
	methods: {
		change: method(PlanChange),
		/** Sends the prompt now, whether the schedule is on or off; the next planned run stays. */
		runNow: method(),
	},
	ticks: {
		read: { label: messages.message("tickRead"), gives: ["plan", "next", "last"], atLeast: viewer },
		edit: { label: messages.message("tickEdit"), gives: ["read", "change", "runNow"], atLeast: editor },
	},
	input: NewPlan,
});

export type ScheduleId = IdOf<typeof ScheduleKind>;
export const ScheduleId = str<ScheduleId>();
