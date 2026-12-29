// The settings' part on their Settings face: a switch or a field per way to notify, and a test.
import { Button, ControlAndLabel, Input, Stack, Text } from "@earendil-works/elanor-react";
import {
	ErrorLine,
	InputRow,
	RowList,
	RowNote,
	SwitchRow,
	type ThingSettingsProps,
	useAction,
	useMessages,
	useNarrowViewport,
} from "@earendil-works/pi-roam/v1/web";
import { useState } from "react";
import type { SettingsChange, SettingsKind } from "./contract.ts";
import { messages } from "./messages.ts";

export const SETTINGS_READ = ["settings"] as const;

export function SettingsPart({ held, readOnly }: ThingSettingsProps<typeof SettingsKind, typeof SETTINGS_READ>) {
	const { desktop, sound, ntfy, answer } = held.data.settings;
	const edit = readOnly ? undefined : held.can.edit;
	const action = useAction(held);
	const { t } = useMessages(messages);
	// On a phone, a row's field is too short to read an address in, beside its label and Save: it gets a line of its own.
	const narrow = useNarrowViewport();
	// The address typed and not saved yet; none: the field shows the saved one.
	const [draft, setDraft] = useState<string>();
	// What the last test came to, shown while the settings are those it was sent with.
	const [tested, setTested] = useState<{ readonly with: string; readonly problems: readonly string[] }>();
	const current = JSON.stringify([desktop, sound, ntfy]);
	const problems = tested?.with === current ? tested.problems : undefined;
	const typed = draft?.trim();
	const unsaved = typed !== undefined && typed !== ntfy;
	const change = async (fields: SettingsChange) => {
		if (edit === undefined) return false;
		return (await action.run((ctx) => edit.change(fields, ctx))).kind === "done";
	};
	const save = async () => {
		if (unsaved && (await change({ ntfy: typed }))) setDraft((now) => (now === draft ? undefined : now));
	};
	const test = async () => {
		if (edit === undefined) return;
		setTested(undefined);
		const result = await action.run((ctx) => edit.test({}, ctx));
		if (result.kind === "done") setTested({ with: current, problems: result.value });
	};
	const toggle = (field: "desktop" | "sound" | "answer") =>
		edit === undefined ? undefined : (on: boolean) => void change({ [field]: on });
	const anyOn = desktop || sound || ntfy !== "";
	const field = { placeholder: "https://ntfy.sh/my-secret-topic", value: draft ?? ntfy };
	const saveButton = (
		<Button disabled={!unsaved} hierarchy="secondary" onClick={save} pending={action.pending}>
			{t("save")}
		</Button>
	);
	return (
		<Stack align="stretch" gap="small">
			<RowNote>{t("about")}</RowNote>
			<RowList>
				<SwitchRow
					checked={desktop}
					description={t("desktopWhere")}
					disabled={action.pending}
					label={t("desktop")}
					onChange={toggle("desktop")}
				/>
				<SwitchRow
					checked={sound}
					description={t("desktopWhere")}
					disabled={action.pending}
					label={t("sound")}
					onChange={toggle("sound")}
				/>
				{edit !== undefined && !narrow && (
					<InputRow
						{...field}
						description={t("ntfyWhere")}
						end={saveButton}
						label={t("ntfy")}
						onChange={setDraft}
						onSubmit={() => void save()}
					/>
				)}
			</RowList>
			{edit !== undefined && narrow && (
				<>
					<ControlAndLabel description={t("ntfyWhere")} label={t("ntfy")}>
						<Input
							{...field}
							autoCapitalize="none"
							autoComplete="off"
							onChange={(event) => setDraft(event.currentTarget.value)}
							onKeyDown={(event) => {
								if (event.key === "Enter") void save();
							}}
							spellCheck={false}
						/>
					</ControlAndLabel>
					{saveButton}
				</>
			)}
			<RowList>
				<SwitchRow
					checked={answer}
					description={t("answerWhere")}
					disabled={action.pending}
					label={t("answer")}
					onChange={toggle("answer")}
				/>
			</RowList>
			{edit !== undefined && (
				<Button disabled={!anyOn || unsaved} hierarchy="secondary" onClick={test} pending={action.pending}>
					{t("test")}
				</Button>
			)}
			{!anyOn && <Text>{t("nothingOn")}</Text>}
			{problems?.length === 0 && <Text>{t("sent")}</Text>}
			<ErrorLine text={action.error ?? (problems?.length ? problems.join("\n") : undefined)} />
		</Stack>
	);
}
