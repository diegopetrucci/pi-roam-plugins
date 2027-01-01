// The settings' part in a page of a real browser on a real server: a switch writes at once, the address once it is saved,
// and a test says how it went. A test is only sent with the desktop off and a stand-in as the ntfy server: a real
// notification would show on the machine that runs this.
import assert from "node:assert/strict";
import { afterEach, beforeEach, it } from "node:test";
import { type ComponentPage, componentPage } from "@earendil-works/pi-roam/v1/testing/component";
import { useThing } from "@earendil-works/pi-roam/v1/web";
import { waitFor } from "@testing-library/dom";
import { SettingsKind } from "../contract.ts";
import { SETTINGS_READ, SettingsPart } from "../settings-part.tsx";
import { changeSettings, findSettings, ntfyAnswers, startNtfy, stopNtfy, type Where } from "./settings-page.node.ts";

const NO_ROUTE = { value: undefined, inner: [], go: () => {}, replace: () => {} };

function Page({ workspace, thing }: Where) {
	const hold = useThing(SettingsKind, workspace, thing, SETTINGS_READ);
	return hold.kind === "ready" ? (
		<SettingsPart
			held={hold.held}
			kept={null}
			readOnly={false}
			route={NO_ROUTE}
			thing={thing}
			workspace={workspace}
		/>
	) : null;
}

let page: ComponentPage;
let settings: Where;
beforeEach(async () => {
	page = await componentPage({ as: "owner", builtIns: ["things", "transcript", "mentions", "preferences"] });
	settings = await findSettings();
});
afterEach(stopNtfy);

/** The changes the page sent. */
const changes = () =>
	page.calls.log
		.filter(({ contract, method }) => contract === SettingsKind.name && method === "change")
		.map(({ args }) => args[0]);
const button = (name: string) => page.screen.getByRole<HTMLButtonElement>("button", { name });

it("saves the address on Save, a switch at once", async () => {
	page.render(<Page {...settings} />);
	const field = await page.screen.findByPlaceholderText<HTMLInputElement>(/ntfy/);
	assert.equal(button("Save").disabled, true);
	assert.equal(button("Send a test").disabled, false);
	await page.user.type(field, "https://ntfy.example/x");
	assert.deepEqual(changes(), []);
	assert.equal(button("Send a test").disabled, true, "the address isn't saved yet");
	await page.user.click(button("Save"));
	await waitFor(() => assert.equal(button("Send a test").disabled, false));
	assert.deepEqual(changes(), [{ ntfy: "https://ntfy.example/x" }]);
	await page.user.click(page.screen.getByRole("switch", { name: /^Sound/ }));
	await waitFor(() => assert.ok(page.screen.queryByRole("switch", { name: /^Sound/, checked: true }) !== null));
	assert.deepEqual(changes().slice(1), [{ sound: true }]);
	assert.equal(field.value, "https://ntfy.example/x");
	await page.user.click(page.screen.getByRole("switch", { name: /^Show the answer/, checked: true }));
	await waitFor(() => assert.ok(page.screen.queryByRole("switch", { name: /^Show the answer/, checked: false })));
	assert.deepEqual(changes().slice(2), [{ answer: false }]);
});

for (const [on, viewport] of Object.entries({
	"a phone": { width: 390, height: 844, phone: true },
	"a computer": { width: 1280, height: 900, phone: false },
}))
	it(`shows a whole address on ${on}`, async () => {
		await page.setViewport(viewport);
		// As wide as the settings page lets a thing's settings be.
		page.render(
			<div style={{ maxWidth: "40rem" }}>
				<Page {...settings} />
			</div>,
		);
		const field = await page.screen.findByLabelText<HTMLInputElement>(/ntfy topic/);
		const address = "https://ntfy.sh/pi-example-0123456789abcdef";
		await page.user.type(field, address);
		assert.ok(field.scrollWidth <= field.clientWidth, `${field.scrollWidth} px of text in ${field.clientWidth} px`);
		await page.user.click(button("Save"));
		await waitFor(() => assert.deepEqual(changes(), [{ ntfy: address }]));
	});

it("says how a test went, until the settings change", async () => {
	const ntfy = await startNtfy();
	await changeSettings(settings, { desktop: false, ntfy });
	page.render(<Page {...settings} />);
	await page.screen.findByRole("switch", { name: /^Desktop/, checked: false });
	await page.user.click(button("Send a test"));
	await page.screen.findByText("Sent.");
	await changeSettings(settings, { ntfy: `${ntfy}-theirs` });
	await waitFor(() => assert.ok(page.screen.queryByText("Sent.") === null, "someone else changed the settings"));
	await ntfyAnswers(403);
	await page.user.click(button("Send a test"));
	await page.screen.findByText("ntfy answered 403");
	await page.user.click(page.screen.getByRole("switch", { name: /^Sound/ }));
	await waitFor(() => assert.ok(page.screen.queryByText("ntfy answered 403") === null));
});

it("offers no test with everything off", async () => {
	page.render(<Page {...settings} />);
	await page.user.click(await page.screen.findByRole("switch", { name: /^Desktop/, checked: true }));
	await waitFor(() => assert.equal(button("Send a test").disabled, true));
	await page.screen.findByText("Turn on at least one of these first.");
	assert.deepEqual(changes(), [{ desktop: false }]);
});
