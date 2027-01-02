// The line in a conversation that was compacted in a pause, below Pi Roam's own "Context compacted".
import { RowNote, useMessages } from "@earendil-works/pi-roam/v1/web";
import type { Compacted } from "./contract.ts";
import { messages } from "./messages.ts";

export function CompactedLine({ tokens, spent, without }: Compacted) {
	const { t } = useMessages(messages);
	return (
		<RowNote>
			{t("compacted", tokens)}{" "}
			{spent !== undefined && without !== undefined && `${t("compactedCost", spent, without)} `}
			{t("compactedKept")}
		</RowNote>
	);
}
