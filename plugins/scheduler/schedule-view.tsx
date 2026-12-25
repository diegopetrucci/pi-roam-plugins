// A schedule's view: when it runs next, how the last run went, and for those who may edit its fields, switch and run.
import { Button, Stack, Switch, Text } from "@earendil-works/elanor-react";
import { NO_TIME } from "@earendil-works/pi-roam/v1";
import { ErrorLine, type ThingViewProps, useAction, useMessages } from "@earendil-works/pi-roam/v1/web";
import { useId, useState } from "react";
import type { ScheduleKind } from "./contract.ts";
import { messages } from "./messages.ts";
import { complete, type Draft, PlanFields } from "./plan-fields.tsx";

export const SCHEDULE_READ = ["plan", "next", "last"] as const;

/** The fields of `value` that differ from `saved`. */
function changesFrom(saved: Draft, value: Draft): Partial<Draft> {
	return {
		...(value.prompt === saved.prompt ? {} : { prompt: value.prompt }),
		...(value.time === saved.time ? {} : { time: value.time }),
		...(value.days.join() === saved.days.join() ? {} : { days: value.days }),
		...(value.timeZone === saved.timeZone ? {} : { timeZone: value.timeZone }),
	};
}

export function ScheduleScreen({ held }: ThingViewProps<typeof ScheduleKind, typeof SCHEDULE_READ>) {
	const { plan, next, last } = held.data;
	const edit = held.can.edit;
	const action = useAction(held);
	const { t } = useMessages(messages);
	const onLabel = useId();
	// The fields the person changed and the server hasn't taken yet, and only those: the others show the plan as it is
	// now, and a save leaves them to whoever changes them meanwhile.
	const [draft, setDraft] = useState<Partial<Draft>>({});
	const { enabled, ...saved } = plan;
	const shown = { ...saved, ...draft };
	const changed = Object.keys(draft).length > 0;
	const when = (at: number) =>
		new Intl.DateTimeFormat(undefined, {
			dateStyle: "full",
			timeStyle: "short",
			timeZone: plan.timeZone,
		}).format(at);
	const save = async () => {
		if (edit === undefined) return;
		const result = await action.run((ctx) => edit.change(draft, ctx));
		if (result.kind === "done") setDraft((now) => (now === draft ? {} : now));
	};
	return (
		<Stack gap="medium">
			<Text data-schedule-next={next}>{next === NO_TIME ? t("off") : t("next", when(next))}</Text>
			{last !== null && (
				<Text>
					{last.problem === "" ? t("lastSent", when(last.at)) : t("lastFailed", when(last.at), last.problem)}
				</Text>
			)}
			<Stack align="center" direction="row" gap="small">
				<Switch.Root
					aria-labelledby={onLabel}
					checked={enabled}
					disabled={edit === undefined || action.pending}
					onCheckedChange={(on: boolean) => void action.run(async (ctx) => edit?.change({ enabled: on }, ctx))}
				>
					<Switch.Thumb />
				</Switch.Root>
				<Text id={onLabel}>{t("on")}</Text>
			</Stack>
			<PlanFields
				onChange={(value) => setDraft(changesFrom(saved, value))}
				readOnly={edit === undefined}
				value={shown}
			/>
			{edit !== undefined && (
				<Stack direction="row" gap="small">
					<Button disabled={!changed || !complete(shown)} onClick={save} pending={action.pending}>
						{t("save")}
					</Button>
					<Button
						disabled={changed}
						hierarchy="tertiary"
						onClick={() => action.run((ctx) => edit.runNow(ctx))}
						pending={action.pending}
					>
						{t("runNow")}
					</Button>
				</Stack>
			)}
			<ErrorLine text={action.error} />
		</Stack>
	);
}
