// The settings' part, the form for one place and the line in a conversation, in a page of a real browser.
import assert from "node:assert/strict";
import { beforeEach, it } from "node:test";
import { type ComponentPage, componentPage } from "@earendil-works/pi-roam/v1/testing/component";
import { useThing } from "@earendil-works/pi-roam/v1/web";
import { waitFor } from "@testing-library/dom";
import { CompactedLine } from "../compacted-line.tsx";
import { SettingsKind } from "../contract.ts";
import { SETTINGS_READ, SettingsMake, SettingsPart } from "../settings-part.tsx";
import { count, findSettings, type Where } from "./settings-page.node.ts";

const NO_ROUTE = { value: undefined, inner: [], go: () => {}, replace: () => {} };

function Page({ workspace, thing, readOnly = false }: Where & { readonly readOnly?: boolean }) {
	const hold = useThing(SettingsKind, workspace, thing, SETTINGS_READ);
	return hold.kind === "ready" ? (
		<SettingsPart
			held={hold.held}
			kept={null}
			readOnly={readOnly}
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

const pick = async (size: string) => {
	await page.user.click(await page.screen.findByRole("combobox", { name: /^From/ }));
	await page.user.click(await page.screen.findByRole("option", { name: size }));
};

it("is on from 200,000 tokens, and saves a change at once", async () => {
	page.render(<Page {...settings} />);
	const box = await page.screen.findByRole("combobox", { name: /^From/ });
	assert.match(box.textContent ?? "", /200,000/);
	await page.screen.findByText("Nothing was compacted in a pause yet.");
	await pick("300,000 tokens");
	await waitFor(() => assert.match(box.textContent ?? "", /300,000/));
	await page.user.click(page.screen.getByRole("switch", { name: /^Compact in pauses/, checked: true }));
	await page.screen.findByRole("switch", { name: /^Compact in pauses/, checked: false });
	assert.deepEqual(
		page.calls.log
			.filter(({ contract, method }) => contract === SettingsKind.name && method === "change")
			.map(({ args }) => args[0]),
		[{ tokens: 300_000 }, { on: false }],
	);
});

it("says what it saved, and counts from zero again", async () => {
	await count(settings, {
		period: 0,
		compactions: 2,
		failed: 1,
		tokens: 600_000,
		spent: 0.5,
		wentOn: 1,
		saved: 1.75,
		searches: 3,
	});
	page.render(<Page {...settings} />);
	await page.screen.findByText(/2 compactions of 600,000 tokens together\. 1 of 2 went on afterwards\./);
	page.screen.getByText(/1 try gave no summary/);
	page.screen.getByText(/cost about \$1\.75 less, for \$0\.50 spent on summaries: \$1\.25 saved\./);
	page.screen.getByText(/searched older messages 3 times\./);
	await page.user.click(page.screen.getByRole("button", { name: "Reset the count" }));
	await page.screen.findByText("Nothing was compacted in a pause yet.");
});

it("starts a place's own settings from those they replace", async () => {
	const states: unknown[] = [];
	page.render(
		<SettingsMake
			blocked={false}
			onState={(state) => void states.push(state)}
			overrides={settings.thing}
			prefill={undefined}
			workspace={settings.workspace}
		/>,
	);
	await pick("400,000 tokens");
	await waitFor(() => assert.deepEqual(states.at(-1), { kind: "ready", input: { on: true, tokens: 400_000 } }));
});

it("tells people in the conversation what happened, with money only where prices are known", async () => {
	page.render(
		<>
			<CompactedLine tokens={312_345} spent={0.163} without={1.562} />
			<CompactedLine tokens={250_000} />
		</>,
	);
	const [priced, free] = await page.screen.findAllByText(/^Compacted in a pause/);
	assert.match(
		priced!.textContent!,
		/312,345 tokens.*cost about \$0\.16\. Without it.*for about \$1\.56\..*can't be undone/,
	);
	assert.match(free!.textContent!, /250,000 tokens.*can't be undone/);
	assert.doesNotMatch(free!.textContent!, /\$/);
});
