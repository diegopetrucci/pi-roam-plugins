// The settings' part on page stand-ins: a switch writes at once, the address once it is saved, and a test says how it went.
import assert from "node:assert/strict";
import { afterEach, beforeEach, it } from "node:test";
import { BACKGROUND_CONTEXT as context } from "@earendil-works/pi-roam/v1";
import { ids } from "@earendil-works/pi-roam/v1/testing";
import { type PageStandIns, pageStandIns, standIn, standInValue } from "@earendil-works/pi-roam/v1/testing/page";
import { useThing } from "@earendil-works/pi-roam/v1/web";
import { waitFor } from "@testing-library/dom";
import { FIRST_SETTINGS, type Settings, type SettingsChange, SettingsKind } from "../contract.ts";
import { SETTINGS_READ, SettingsPart } from "../settings-part.tsx";
import notifyWeb from "../web.tsx";

const pi = ids.workspace("pi");
const thing = ids.thing("n1", SettingsKind);
const NO_ROUTE = { value: undefined, inner: [], go: () => {}, replace: () => {} };

function Page() {
	const hold = useThing(SettingsKind, pi, thing, SETTINGS_READ);
	return hold.kind === "ready" ? (
		<SettingsPart held={hold.held} kept={null} readOnly={false} route={NO_ROUTE} thing={thing} workspace={pi} />
	) : null;
}

let page: PageStandIns;
let changes: SettingsChange[];
let problems: string[];
let settings: ReturnType<typeof standInValue<Settings>>;
beforeEach(async () => {
	changes = [];
	problems = [];
	settings = standInValue<Settings>(FIRST_SETTINGS);
	page = await pageStandIns(
		{
			tree: {
				workspace: pi,
				kind: ids.kind("pi.things.pi"),
				name: "Root",
				things: [{ thing, kind: SettingsKind.name, name: "Notifications", ticks: ["read", "edit"] }],
			},
			serve: [
				standIn(SettingsKind, ({ self }) => ({
					settings: () => settings.watch(self),
					change: async (change) => {
						changes.push(change);
						settings.set({ ...settings.value, ...change });
						return null;
					},
					test: async () => problems,
				})),
			],
			builtIns: ["things", "transcript", "mentions", "preferences"],
			facets: [{ name: "notify", facet: notifyWeb }],
		},
		context,
	);
	page.render(<Page />);
});
afterEach(() => page.close(context));

const button = (name: string) => page.screen.getByRole<HTMLButtonElement>("button", { name });

it("saves the address on Save, a switch at once", async () => {
	const field = await page.screen.findByPlaceholderText<HTMLInputElement>(/ntfy/);
	assert.equal(button("Save").disabled, true);
	await page.user.type(field, "https://ntfy.sh/x");
	assert.deepEqual(changes, []);
	assert.equal(button("Send a test").disabled, true, "the address isn't saved yet");
	await page.user.click(button("Save"));
	await waitFor(() => assert.deepEqual(changes, [{ ntfy: "https://ntfy.sh/x" }]));
	await page.user.click(page.screen.getByRole("switch", { name: /^Sound/ }));
	await waitFor(() => assert.deepEqual(changes[1], { sound: true }));
	assert.deepEqual(page.errors, []);
});

it("says how a test went, and offers none with everything off", async () => {
	await page.screen.findByPlaceholderText(/ntfy/);
	await page.user.click(button("Send a test"));
	await page.screen.findByText("Sent.");
	settings.set({ ...FIRST_SETTINGS, ntfy: "https://ntfy.sh/theirs" });
	await waitFor(() => assert.ok(page.screen.queryByText("Sent.") === null, "someone else changed the settings"));
	settings.set(FIRST_SETTINGS);
	problems = ["ntfy answered 403"];
	await page.user.click(button("Send a test"));
	await page.screen.findByText("ntfy answered 403");
	await page.user.click(page.screen.getByRole("switch", { name: /^Desktop/ }));
	await waitFor(() => assert.equal(button("Send a test").disabled, true));
	assert.ok(page.screen.queryByText("ntfy answered 403") === null);
});
