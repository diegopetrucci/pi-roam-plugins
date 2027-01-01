// The settings' part in a page of a real browser on a real server, and the form of a cap for one place.
import assert from "node:assert/strict";
import { beforeEach, it } from "node:test";
import { type ComponentPage, componentPage } from "@earendil-works/pi-roam/v1/testing/component";
import { useThing } from "@earendil-works/pi-roam/v1/web";
import { waitFor } from "@testing-library/dom";
import { CapKind } from "../contract.ts";
import { CapMake, SETTINGS_READ, SettingsPart } from "../settings-part.tsx";
import { findCap, type Where } from "./settings-page.node.ts";

const NO_ROUTE = { value: undefined, inner: [], go: () => {}, replace: () => {} };

function Page({ workspace, thing }: Where) {
	const hold = useThing(CapKind, workspace, thing, SETTINGS_READ);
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
let cap: Where;
beforeEach(async () => {
	page = await componentPage({ as: "owner", builtIns: ["things", "transcript", "mentions", "preferences"] });
	cap = await findCap();
});

const pick = async (limit: string) => {
	await page.user.click(await page.screen.findByRole("combobox", { name: /^Limit/ }));
	await page.user.click(await page.screen.findByRole("option", { name: limit }));
};

it("is on at 350,000 tokens, and saves a change at once", async () => {
	page.render(<Page {...cap} />);
	const box = await page.screen.findByRole("combobox", { name: /^Limit/ });
	assert.match(box.textContent ?? "", /350,000 tokens/);
	await pick("500,000 tokens");
	await waitFor(() => assert.match(box.textContent ?? "", /500,000 tokens/));
	await page.user.click(page.screen.getByRole("switch", { name: /^Cap large models/, checked: true }));
	await page.screen.findByRole("switch", { name: /^Cap large models/, checked: false });
	assert.deepEqual(
		page.calls.log
			.filter(({ contract, method }) => contract === CapKind.name && method === "change")
			.map(({ args }) => args[0]),
		[{ limit: 500_000 }, { enabled: false }],
	);
});

it("starts a place's own cap from the one it replaces", async () => {
	const states: unknown[] = [];
	page.render(
		<CapMake
			blocked={false}
			onState={(state) => void states.push(state)}
			overrides={cap.thing}
			prefill={undefined}
			workspace={cap.workspace}
		/>,
	);
	await pick("200,000 tokens");
	await waitFor(() => assert.deepEqual(states.at(-1), { kind: "ready", input: { enabled: true, limit: 200_000 } }));
});
