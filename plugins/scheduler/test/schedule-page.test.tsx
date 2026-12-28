// A schedule's view in a page of a real browser on a real server: only what the person changed is saved, runs can't start
// from unsaved fields, and a reader gets no way to change anything.
import assert from "node:assert/strict";
import { beforeEach, it } from "node:test";
import { idOf } from "@earendil-works/pi-roam/v1";
import { SessionWorkspace } from "@earendil-works/pi-roam/v1/sessions";
import { targetPath } from "@earendil-works/pi-roam/v1/testing";
import { type ComponentPage, componentPage } from "@earendil-works/pi-roam/v1/testing/component";
import { PageView, usePageView } from "@earendil-works/pi-roam/v1/web";
import { waitFor } from "@testing-library/dom";
import { EVERY_DAY, type Plan, ScheduleKind, ScheduleView } from "../contract.ts";
import { schedulerPlugin } from "../plugin.ts";
import { changePlan, type Where } from "./schedule-page.node.ts";

const PLAN: Plan = { prompt: "Hi", time: "08:30", days: EVERY_DAY, timeZone: "Europe/Rome", enabled: true };
const BY = { kind: "plugin", plugin: schedulerPlugin.name } as const;

function Page() {
	return <PageView current page={usePageView()} />;
}

let page: ComponentPage;
let schedule: Where;
beforeEach(async () => {
	page = await componentPage({
		as: "editor",
		builtIns: ["things", "transcript", "mentions", "preferences"],
		address: async ({ pi, team }, things) => {
			const session = {
				kind: SessionWorkspace.name,
				workspace: team,
				name: "Garden",
				input: { model: null },
				by: BY,
			};
			const workspace = await things.makeWorkspace(session);
			const morning = { kind: ScheduleKind.name, workspace, name: "Morning", input: PLAN, by: BY };
			const thing = idOf(ScheduleKind, { kind: ScheduleKind.name, thing: await things.make(morning) })!;
			schedule = { workspace, thing };
			return targetPath([pi, team, workspace], { kind: "thing", ...schedule }, { kind: "view", view: ScheduleView });
		},
	});
	page.render(<Page />);
});

/** The changes the page sent. */
const changes = () =>
	page.calls.log
		.filter(({ contract, method }) => contract === ScheduleKind.name && method === "change")
		.map(({ args }) => args[0]);
const disabled = (name: string) => page.screen.getByRole<HTMLButtonElement>("button", { name }).disabled;

it("saves the changed fields once they are complete", async () => {
	const prompt = await page.screen.findByLabelText<HTMLTextAreaElement>("Prompt");
	assert.equal(disabled("Save"), true);
	assert.equal(disabled("Run now"), false);
	await page.user.clear(prompt);
	assert.equal(disabled("Save"), true, "no prompt");
	await page.user.type(prompt, "Water the plants.");
	assert.equal(disabled("Run now"), true, "unsaved");
	await page.user.click(page.screen.getByRole("button", { name: "Sun" }));
	await page.user.click(page.screen.getByRole("button", { name: "Save" }));
	await waitFor(() => assert.equal(disabled("Run now"), false));
	assert.deepEqual(changes(), [{ prompt: "Water the plants.", days: [1, 2, 3, 4, 5, 6] }]);
	assert.equal(prompt.value, "Water the plants.");
	await page.user.click(page.screen.getByRole("switch"));
	await page.screen.findByText("Off: no run is planned.");
	assert.deepEqual(changes().slice(1), [{ enabled: false }]);
});

it("keeps what someone else changed meanwhile", async () => {
	const prompt = await page.screen.findByLabelText<HTMLTextAreaElement>("Prompt");
	const time = () => page.screen.getByLabelText<HTMLInputElement>(/^Time \(/).value;
	await page.user.type(prompt, "!");
	await changePlan(schedule, { time: "10:00" });
	await waitFor(() => assert.equal(time(), "10:00"));
	assert.equal(prompt.value, "Hi!");
	await page.user.click(page.screen.getByRole("button", { name: "Save" }));
	await waitFor(() => assert.equal(disabled("Run now"), false));
	assert.deepEqual(changes(), [{ prompt: "Hi!" }]);
	assert.equal(time(), "10:00");
});

it("offers a reader no change", async () => {
	await page.screen.findByRole("button", { name: "Save" });
	await page.setRole("viewer");
	await waitFor(() => assert.ok(page.screen.queryByRole("button", { name: "Save" }) === null));
	assert.equal(page.screen.getByLabelText<HTMLTextAreaElement>("Prompt").readOnly, true);
	assert.equal(disabled("Sun"), true);
});
