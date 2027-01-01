// The cap's Settings part and its make form (Override here): a switch and the limit.
import { Stack } from "@earendil-works/elanor-react";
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
import { type Cap, type CapChange, CapKind, FIRST_CAP, LIMITS } from "./contract.ts";
import { messages } from "./messages.ts";

export const SETTINGS_READ = ["cap"] as const;

export function SettingsPart({ held, readOnly }: ThingSettingsProps<typeof CapKind, typeof SETTINGS_READ>) {
	const edit = readOnly ? undefined : held.can.edit;
	const action = useAction(held);
	return (
		<Stack align="stretch" gap="small">
			<Rows
				cap={held.data.cap}
				change={edit === undefined ? undefined : (fields) => void action.run((ctx) => edit.change(fields, ctx))}
				pending={action.pending}
				row={SwitchRow}
			/>
			<ErrorLine text={action.error} />
		</Stack>
	);
}

type Make = MakeProps<Cap>;

/** The make form, starting from the cap it overrides. */
export function CapMake({ overrides, ...props }: Make) {
	return overrides === undefined ? (
		<MakeForm {...props} start={FIRST_CAP} />
	) : (
		<FromThing {...props} thing={overrides} />
	);
}

function FromThing({ thing, ...props }: Make & { readonly thing: ThingId }) {
	const { start } = useOverriddenStart(CapKind, props.workspace, thing, SETTINGS_READ, ({ cap }) => cap, FIRST_CAP);
	return start === undefined ? null : <MakeForm {...props} start={start} />;
}

function MakeForm({ blocked, onState, prefill, start }: Make & { readonly start: Cap }) {
	const [cap, setCap] = useState<Cap>({ ...start, ...prefill });
	useMakeState(onState, () => ({ kind: "ready", input: cap }), [cap]);
	return (
		<Rows
			cap={cap}
			change={blocked ? undefined : (fields) => setCap({ ...cap, ...fields })}
			pending={blocked}
			row={CheckRow}
		/>
	);
}

/** The switch and the limit; read only without `change`. */
function Rows({
	cap,
	change,
	pending,
	row: Row,
}: {
	readonly cap: Cap;
	readonly change: ((fields: CapChange) => void) | undefined;
	readonly pending: boolean;
	readonly row: typeof CheckRow;
}) {
	const { t } = useMessages(messages);
	return (
		<>
			<RowNote>{t("about")}</RowNote>
			<RowList>
				<Row
					checked={cap.enabled}
					disabled={pending}
					label={t("enabled")}
					onChange={change === undefined ? undefined : (enabled) => change({ enabled })}
				/>
				<LimitRow
					format={(tokens) => t("tokens", tokens)}
					label={t("limit")}
					onPick={change === undefined ? undefined : (limit) => change({ limit })}
					pending={pending}
					presets={LIMITS}
					value={cap.limit}
				/>
			</RowList>
			<RowNote>{t("limitLine")}</RowNote>
		</>
	);
}
