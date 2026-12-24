// A schedule's view on page stand-ins: only what the person changed is saved, runs can't start from unsaved fields, and a reader gets no
// way to change anything.
import assert from "node:assert/strict";
import { afterEach, beforeEach, it } from "node:test";
import { BACKGROUND_CONTEXT as context, NO_TIME } from "@earendil-works/pi-roam/v1";
import { ids } from "@earendil-works/pi-roam/v1/testing";
import { type PageStandIns, pageStandIns, standIn, standInValue } from "@earendil-works/pi-roam/v1/testing/page";
import { PageView, usePageView } from "@earendil-works/pi-roam/v1/web";
import { waitFor } from "@testing-library/dom";
import { EVERY_DAY, type Plan, type PlanChange, ScheduleKind, ScheduleView } from "../contract.ts";
import schedulerWeb from "../web.tsx";

const pi = ids.workspace("pi");
const schedule = ids.thing("s1", ScheduleKind);
const PLAN: Plan = { prompt: "Hi", time: "08:30", days: EVERY_DAY, timeZone: "Europe/Rome", enabled: true };

function Page() {
	return <PageView current page={usePageView()} />;
}

let page: PageStandIns;
let changes: PlanChange[];
let plan: ReturnType<typeof standInValue<Plan>>;
beforeEach(async () => {
	changes = [];
	plan = standInValue<Plan>(PLAN);
	const next = standInValue(NO_TIME);
	const last = standInValue(null);
	page = await pageStandIns(
		{
			tree: {
				workspace: pi,
				kind: ids.kind("pi.things.pi"),
				name: "Root",
				things: [{ thing: schedule, kind: ScheduleKind.name, name: "Morning", ticks: ["read", "edit"] }],
			},
			serve: [
				standIn(ScheduleKind, ({ self }) => ({
					plan: () => plan.watch(self),
					next: () => next.watch(self),
					last: () => last.watch(self),
					change: async (change) => {
						changes.push(change);
						plan.set({ ...plan.value, ...change });
						return null;
					},
					runNow: async () => null,
				})),
			],
			builtIns: ["things", "transcript", "mentions", "preferences"],
			facets: [{ name: "scheduler", facet: schedulerWeb }],
			address: `/w/${pi}/t/${schedule}?view=${ScheduleView}`,
		},
		context,
	);
	page.render(<Page />);
});
afterEach(() => page.close(context));

const disabled = (name: string) => page.screen.getByRole<HTMLButtonElement>("button", { name }).disabled;

it("saves the changed fields once they are complete", async () => {
	const prompt = await page.screen.findByLabelText<HTMLTextAreaElement>("Prompt");
	assert.equal(disabled("Save"), true);
	await page.user.clear(prompt);
	assert.equal(disabled("Save"), true, "no prompt");
	await page.user.type(prompt, "Water the plants.");
	assert.equal(disabled("Run now"), true, "unsaved");
	await page.user.click(page.screen.getByRole("button", { name: "Sun" }));
	await page.user.click(page.screen.getByRole("button", { name: "Save" }));
	await waitFor(() => assert.equal(disabled("Run now"), false));
	assert.deepEqual(changes, [{ prompt: "Water the plants.", days: [1, 2, 3, 4, 5, 6] }]);
	await page.user.click(page.screen.getByRole("switch"));
	await waitFor(() => assert.deepEqual(changes[1], { enabled: false }));
	assert.deepEqual(page.errors, []);
});

it("keeps what someone else changed meanwhile", async () => {
	const prompt = await page.screen.findByLabelText<HTMLTextAreaElement>("Prompt");
	await page.user.type(prompt, "!");
	plan.set({ ...PLAN, time: "10:00" });
	await waitFor(() => assert.equal(page.screen.getByLabelText<HTMLInputElement>(/^Time \(/).value, "10:00"));
	await page.user.click(page.screen.getByRole("button", { name: "Save" }));
	await waitFor(() => assert.deepEqual(changes, [{ prompt: "Hi!" }]));
});

it("offers a reader no change", async () => {
	await page.screen.findByLabelText("Prompt");
	page.behavior.setTicks(schedule, ["read"]);
	await waitFor(() => assert.ok(page.screen.queryByRole("button", { name: "Save" }) === null));
	assert.equal(page.screen.getByLabelText<HTMLTextAreaElement>("Prompt").readOnly, true);
	assert.equal(disabled("Sun"), true);
});
