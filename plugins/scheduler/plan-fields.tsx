// A plan's fields: in the make form and in a schedule's view.
import { Button, Field, Input, Stack, TextArea } from "@earendil-works/elanor-react";
import { useMessages } from "@earendil-works/pi-roam/v1/web";
import { EVERY_DAY, type Plan } from "./contract.ts";
import { messages } from "./messages.ts";

/** The fields a person types; whether the schedule is on is its view's switch. */
export type Draft = Omit<Plan, "enabled">;

export const complete = ({ prompt, time, days, timeZone }: Draft): boolean =>
	prompt.trim() !== "" && /^([01]\d|2[0-3]):[0-5]\d$/.test(time) && days.length > 0 && timeZone.trim() !== "";

/** Weekday `day` (1: Monday) in the reader's language. 1 January 2024 was a Monday. */
const dayName = (day: number) =>
	new Intl.DateTimeFormat(undefined, { weekday: "short", timeZone: "UTC" }).format(Date.UTC(2024, 0, day));

export function PlanFields({
	value,
	onChange,
	readOnly = false,
}: {
	readonly value: Draft;
	readonly onChange: (value: Draft) => void;
	readonly readOnly?: boolean;
}) {
	const { t } = useMessages(messages);
	const toggle = (day: number) =>
		onChange({
			...value,
			days: value.days.includes(day)
				? value.days.filter((each) => each !== day)
				: [...value.days, day].sort((a, b) => a - b),
		});
	return (
		<Stack gap="medium" style={{ maxWidth: "40rem", width: "100%" }}>
			<Field.Root style={{ width: "100%" }}>
				<Field.Label>{t("prompt")}</Field.Label>
				<TextArea
					onValueChange={(prompt: string) => onChange({ ...value, prompt })}
					readOnly={readOnly}
					rows={8}
					style={{ boxSizing: "border-box", width: "100%" }}
					value={value.prompt}
				/>
			</Field.Root>
			<Field.Root>
				<Field.Label>{t("time")}</Field.Label>
				<Input
					onValueChange={(time: string) => onChange({ ...value, time })}
					readOnly={readOnly}
					inputMode="numeric"
					placeholder="08:30"
					value={value.time}
				/>
			</Field.Root>
			<fieldset style={{ border: 0, margin: 0, padding: 0 }}>
				<legend style={{ fontWeight: "bold", padding: 0 }}>{t("days")}</legend>
				<div style={{ display: "flex", flexWrap: "wrap", gap: "0.25rem", marginTop: "0.5rem" }}>
					{EVERY_DAY.map((day) => (
						<Button
							aria-pressed={value.days.includes(day)}
							disabled={readOnly}
							hierarchy={value.days.includes(day) ? "primary" : "tertiary"}
							key={day}
							onClick={() => toggle(day)}
							type="button"
						>
							{dayName(day)}
						</Button>
					))}
				</div>
			</fieldset>
			<Field.Root>
				<Field.Label>{t("timeZone")}</Field.Label>
				<Input
					autoCapitalize="none"
					onValueChange={(timeZone: string) => onChange({ ...value, timeZone })}
					readOnly={readOnly}
					spellCheck={false}
					value={value.timeZone}
				/>
			</Field.Root>
		</Stack>
	);
}
