// The settings' part on their Settings face: the switch, the size, and what compacting in pauses came to so far.
import { Button, Stack } from "@earendil-works/elanor-react";
import type { ThingId } from "@earendil-works/pi-roam/v1";
import {
	CheckRow,
	ErrorLine,
	type MakeProps,
	RowList,
	RowNote,
	SwitchRow,
	type ThingSettingsProps,
	useAction,
	useMakeState,
	useMessages,
	useOverriddenStart,
} from "@earendil-works/pi-roam/v1/web";
import { LimitRow } from "@earendil-works/pi-roam/v1/web/harness";
import { useState } from "react";
import { FIRST_SETTINGS, type Settings, type SettingsChange, SettingsKind, type Tally } from "./contract.ts";
import { messages } from "./messages.ts";

export const SETTINGS_READ = ["settings", "tally"] as const;
const SIZES = [100_000, 150_000, 200_000, 300_000, 400_000, 600_000] as const;

export function SettingsPart({ held, readOnly }: ThingSettingsProps<typeof SettingsKind, typeof SETTINGS_READ>) {
	const { settings, tally } = held.data;
	const edit = readOnly ? undefined : held.can.edit;
	const action = useAction(held);
	const change = (fields: SettingsChange) => void action.run(async (ctx) => edit?.change(fields, ctx));
	return (
		<Stack align="stretch" gap="small">
			<Rows
				onChange={edit === undefined ? undefined : change}
				pending={action.pending}
				row={SwitchRow}
				settings={settings}
			/>
			<TallyLines
				onReset={edit === undefined ? undefined : () => void action.run((ctx) => edit.reset({}, ctx))}
				pending={action.pending}
				tally={tally}
			/>
			<ErrorLine text={action.error} />
		</Stack>
	);
}

function Rows({
	settings,
	onChange,
	pending,
	row: Row,
}: {
	readonly settings: Settings;
	readonly onChange: ((change: SettingsChange) => void) | undefined;
	readonly pending: boolean;
	readonly row: typeof CheckRow;
}) {
	const { t } = useMessages(messages);
	return (
		<>
			<RowNote>{t("about")}</RowNote>
			<RowList>
				<Row
					checked={settings.on}
					description={t("onWhere")}
					disabled={pending}
					label={t("on")}
					onChange={onChange && ((on: boolean) => onChange({ on }))}
				/>
				<LimitRow
					description={t("sizeWhere")}
					format={(tokens) => t("tokens", tokens)}
					label={t("size")}
					onPick={onChange && ((tokens) => onChange({ tokens }))}
					pending={pending}
					presets={SIZES}
					value={settings.tokens}
				/>
			</RowList>
		</>
	);
}

function TallyLines({
	tally,
	onReset,
	pending,
}: {
	readonly tally: Tally;
	readonly onReset: (() => void) | undefined;
	readonly pending: boolean;
}) {
	const { t } = useMessages(messages);
	const { compactions, tokens, failed, wentOn, saved, spent, searches, since } = tally;
	if (compactions === 0 && failed === 0) return <RowNote>{t("noTally")}</RowNote>;
	const day = new Date(since).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
	return (
		<>
			<RowNote>
				{t("tally", compactions, day, tokens)} {compactions > 0 && t("tallyWentOn", wentOn, compactions)}
			</RowNote>
			{failed > 0 && <RowNote>{t("tallyFailed", failed)}</RowNote>}
			{spent > 0 && (
				<RowNote>
					{t("tallyMoney", saved, spent)} {t("tallyPrices")}
				</RowNote>
			)}
			{compactions > 0 && <RowNote>{t("tallySearches", searches)}</RowNote>}
			{onReset && (
				<Stack align="start">
					<Button hierarchy="secondary" onClick={onReset} pending={pending}>
						{t("reset")}
					</Button>
				</Stack>
			)}
		</>
	);
}

/** The make form: a place's own settings, starting from those they replace there. */
export function SettingsMake({ overrides, ...props }: MakeProps<Settings>) {
	return overrides === undefined ? (
		<MakeForm {...props} start={FIRST_SETTINGS} />
	) : (
		<FromThing {...props} thing={overrides} />
	);
}

function FromThing({ thing, ...props }: MakeProps<Settings> & { readonly thing: ThingId }) {
	const { start } = useOverriddenStart(
		SettingsKind,
		props.workspace,
		thing,
		["settings"],
		(data) => data.settings,
		FIRST_SETTINGS,
	);
	return start === undefined ? null : <MakeForm {...props} start={start} />;
}

function MakeForm({ blocked, onState, prefill, start }: MakeProps<Settings> & { readonly start: Settings }) {
	const [settings, setSettings] = useState<Settings>({ ...start, ...prefill });
	useMakeState(onState, () => ({ kind: "ready", input: settings }), [settings]);
	return (
		<Rows
			onChange={blocked ? undefined : (change) => setSettings({ ...settings, ...change })}
			pending={blocked}
			row={CheckRow}
			settings={settings}
		/>
	);
}
