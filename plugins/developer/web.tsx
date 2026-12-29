import { defineFacet, Translations } from "@earendil-works/pi-roam/v1";
import { BuildIcon, CheckRow } from "@earendil-works/pi-roam/v1/web";
import { switchesPage } from "@earendil-works/pi-roam/v1/web/harness";
import { DeveloperKind, SWITCHES } from "./contract.ts";
import { messages } from "./messages.ts";

export default defineFacet((_host, self) => {
	self.contribute(Translations, messages.translations);
	switchesPage(self, DeveloperKind, {
		makeRow: CheckRow,
		title: messages.message("kindTitle"),
		icon: BuildIcon,
		switches: SWITCHES,
		note: messages.message("note"),
		hiddenLine: messages.message("hidden"),
		labels: {
			implement: { label: messages.message("implement") },
			write: { label: messages.message("write") },
			edit: { label: messages.message("edit") },
		},
	});
});
