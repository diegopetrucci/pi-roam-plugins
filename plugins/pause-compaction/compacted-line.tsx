// The line in a conversation that was compacted in a pause, below Pi Roam's own "Context compacted".
import { RowNote, useMessages } from "@earendil-works/pi-roam/v1/web";
import type { Compacted } from "./contract.ts";
import { messages } from "./messages.ts";

export function CompactedLine({ tokens, spent, saves }: Compacted) {
	const { t } = useMessages(messages);
	return (
		<RowNote>
			{t("compacted", tokens)}{" "}
			{spent !== undefined && saves !== undefined && `${t("compactedSaves", spent, saves)} `}
			{t("compactedKept")}
		</RowNote>
	);
}
