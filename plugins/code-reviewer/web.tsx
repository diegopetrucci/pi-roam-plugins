import { defineFacet, Translations } from "@earendil-works/pi-roam/v1";
import { CheckRow, TaskAltIcon } from "@earendil-works/pi-roam/v1/web";
import { switchesPage } from "@earendil-works/pi-roam/v1/web/harness";
import { CodeReviewerKind, SWITCHES } from "./contract.ts";
import { messages } from "./messages.ts";

export default defineFacet((_host, self) => {
	self.contribute(Translations, messages.translations);
	switchesPage(self, CodeReviewerKind, {
		makeRow: CheckRow,
		title: messages.message("kindTitle"),
		icon: TaskAltIcon,
		switches: SWITCHES,
		note: messages.message("note"),
		hiddenLine: messages.message("hidden"),
		labels: {
			review: { label: messages.message("review") },
			search: { label: messages.message("search") },
			files: { label: messages.message("files") },
			run: { label: messages.message("run") },
		},
	});
});
