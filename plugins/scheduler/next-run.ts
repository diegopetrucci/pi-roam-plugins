// When a plan runs next: pure, on the server's `Temporal`.
import type { EpochMs } from "@earendil-works/pi-roam/v1";
import type { Plan } from "./contract.ts";

/** Whether the server knows time zone `timeZone`. */
export function knownTimeZone(timeZone: string): boolean {
	try {
		Temporal.Now.zonedDateTimeISO(timeZone);
		return true;
	} catch {
		return false;
	}
}

/**
 * The first run of `plan` after `after`. The time is the clock's in the plan's zone, so it stays put across daylight
 * saving changes: a time the clock skips runs just after the gap, one it repeats runs the first time only.
 */
export function nextRun({ time, days, timeZone }: Pick<Plan, "time" | "days" | "timeZone">, after: EpochMs): EpochMs {
	const plainTime = Temporal.PlainTime.from(time);
	const today = Temporal.Instant.fromEpochMilliseconds(after).toZonedDateTimeISO(timeZone).toPlainDate();
	// Today up to the same weekday next week, for a plan with one day whose time has passed today.
	for (let ahead = 0; ahead <= 7; ahead++) {
		const day = today.add({ days: ahead });
		if (!days.includes(day.dayOfWeek)) continue;
		const at = day.toZonedDateTime({ timeZone, plainTime }).epochMilliseconds;
		// Cast: an instant's milliseconds are what `EpochMs` brands.
		if (at > after) return at as EpochMs;
	}
	throw new Error("scheduler: a plan has at least one day");
}
