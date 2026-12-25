// The make form: a new schedule's prompt, time, days and time zone (the browser's at first).
import { type MakeProps, useMakeState, useMessages } from "@earendil-works/pi-roam/v1/web";
import { useState } from "react";
import { EVERY_DAY, type NewPlan } from "./contract.ts";
import { messages } from "./messages.ts";
import { complete, type Draft, PlanFields } from "./plan-fields.tsx";

export function ScheduleMake({ onState, prefill }: MakeProps<NewPlan>) {
	const { t } = useMessages(messages);
	const [draft, setDraft] = useState<Draft>(() => ({
		prompt: prefill?.prompt ?? "",
		time: prefill?.time ?? "09:00",
		days: prefill?.days ?? EVERY_DAY,
		timeZone: prefill?.timeZone ?? new Intl.DateTimeFormat().resolvedOptions().timeZone,
	}));
	useMakeState(
		onState,
		() => (complete(draft) ? { kind: "ready", input: draft } : { kind: "missing", line: t("incomplete") }),
		[draft, t],
	);
	return <PlanFields onChange={setDraft} value={draft} />;
}
