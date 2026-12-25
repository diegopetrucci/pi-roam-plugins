import { defineFacet, Translations } from "@earendil-works/pi-roam/v1";
import { AutoAwesomeIcon, CheckRow } from "@earendil-works/pi-roam/v1/web";
import { switchesPage } from "@earendil-works/pi-roam/v1/web/harness";
import { OracleKind, SWITCHES } from "./contract.ts";
import { messages } from "./messages.ts";

export default defineFacet((_host, self) => {
	self.contribute(Translations, messages.translations);
	switchesPage(self, OracleKind, {
		makeRow: CheckRow,
		title: messages.message("kindTitle"),
		icon: AutoAwesomeIcon,
		switches: SWITCHES,
		note: messages.message("note"),
		hiddenLine: messages.message("hidden"),
		labels: {
			ask: { label: messages.message("ask") },
			search: { label: messages.message("search") },
			files: { label: messages.message("files") },
			run: { label: messages.message("run") },
		},
	});
});
