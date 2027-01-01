import { defineFacet, Translations } from "@earendil-works/pi-roam/v1";
import { CheckRow, MenuBookIcon } from "@earendil-works/pi-roam/v1/web";
import { switchesPage } from "@earendil-works/pi-roam/v1/web/harness";
import { GnosisKind, SWITCHES } from "./contract.ts";
import { messages } from "./messages.ts";

export default defineFacet((_host, self) => {
	self.contribute(Translations, messages.translations);
	switchesPage(self, GnosisKind, {
		makeRow: CheckRow,
		title: messages.message("kindTitle"),
		icon: MenuBookIcon,
		switches: SWITCHES,
		note: messages.message("note"),
		hiddenLine: messages.message("hidden"),
		labels: {
			help: { label: messages.message("help"), line: messages.message("helpLine") },
			search: { label: messages.message("search") },
			show: { label: messages.message("show") },
			latest: { label: messages.message("latest") },
			topics: { label: messages.message("topics") },
			write: { label: messages.message("write") },
			edit: { label: messages.message("edit") },
			verify: { label: messages.message("verify") },
			rm: { label: messages.message("rm") },
		},
	});
});
