// When a plan runs next, daylight saving changes included, and how that time is written.
import assert from "node:assert/strict";
import { it } from "node:test";
import { ids } from "@earendil-works/pi-roam/v1/testing";
import { EVERY_DAY } from "../contract.ts";
import { knownTimeZone, nextRun, written } from "../next-run.ts";

const next = (time: string, days: number[], after: string, timeZone = "Europe/Rome") =>
	new Date(nextRun({ time, days, timeZone }, ids.epochMs(Date.parse(after)))).toISOString();

it("runs later today, or tomorrow once today's time has come", () => {
	assert.equal(next("08:30", EVERY_DAY, "2026-12-24T07:29:59Z"), "2026-12-24T07:30:00.000Z");
	assert.equal(next("08:30", EVERY_DAY, "2026-12-24T07:30:00Z"), "2026-12-25T07:30:00.000Z");
});

it("reads the weekday in the plan's time zone", () => {
	// 23:30 UTC on Thursday is Friday in Rome.
	assert.equal(next("08:30", [5], "2026-12-24T23:30:00Z"), "2026-12-25T07:30:00.000Z");
	assert.equal(next("08:30", [4], "2026-12-24T23:30:00Z"), "2026-12-31T07:30:00.000Z");
});

it("waits a week on a one-day plan whose time has passed", () => {
	assert.equal(next("08:30", [4], "2026-12-24T12:00:00Z"), "2026-12-31T07:30:00.000Z");
});

it("keeps the clock's time across daylight saving changes", () => {
	assert.equal(next("08:30", EVERY_DAY, "2026-03-28T12:00:00Z"), "2026-03-29T06:30:00.000Z");
	assert.equal(next("08:30", EVERY_DAY, "2026-10-24T12:00:00Z"), "2026-10-25T07:30:00.000Z");
});

it("runs a skipped time after the gap, and a repeated one once", () => {
	assert.equal(next("02:30", EVERY_DAY, "2026-03-28T12:00:00Z"), "2026-03-29T01:30:00.000Z");
	assert.equal(next("02:30", EVERY_DAY, "2026-10-24T12:00:00Z"), "2026-10-25T00:30:00.000Z");
	assert.equal(next("02:30", EVERY_DAY, "2026-10-25T00:30:00Z"), "2026-10-26T01:30:00.000Z");
});

it("knows IANA time zones only", () => {
	assert.equal(knownTimeZone("Europe/Rome"), true);
	assert.equal(knownTimeZone("Europe/Atlantis"), false);
});

it("writes a time with its day and zone, the offset telling a repeated hour's two times apart", () => {
	const at = (time: string, timeZone: string) => written(ids.epochMs(Date.parse(time)), timeZone);
	assert.equal(
		at("2026-12-31T20:45:30Z", "Europe/Berlin"),
		"Thursday, 31 December 2026 at 21:45 (Europe/Berlin, UTC+01:00)",
	);
	assert.equal(at("2026-12-31T23:00:00Z", "Europe/Rome"), "Friday, 1 January 2027 at 00:00 (Europe/Rome, UTC+01:00)");
	assert.equal(at("2026-10-25T00:30:00Z", "Europe/Rome"), "Sunday, 25 October 2026 at 02:30 (Europe/Rome, UTC+02:00)");
	assert.equal(at("2026-10-25T01:30:00Z", "Europe/Rome"), "Sunday, 25 October 2026 at 02:30 (Europe/Rome, UTC+01:00)");
});
