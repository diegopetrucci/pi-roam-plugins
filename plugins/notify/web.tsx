// The settings on the page: the kind's title and icon, its Settings part and its texts. And the page's move to the session
// of a notification clicked on this Mac.
import { defineFacet, Translations } from "@earendil-works/pi-roam/v1";
import { InboxIcon, pageHold, thingPage } from "@earendil-works/pi-roam/v1/web";
import { SettingsKind } from "./contract.ts";
import { messages } from "./messages.ts";
import { OpenClicked } from "./open-clicked.tsx";
import { SETTINGS_READ, SettingsPart } from "./settings-part.tsx";

export default defineFacet((_host, self) => {
	thingPage(self, SettingsKind, {
		title: messages.message("kindTitle"),
		icon: InboxIcon,
		views: [],
		configuration: true,
		settings: { component: SettingsPart, read: SETTINGS_READ },
	});
	pageHold(self, OpenClicked);
	self.contribute(Translations, messages.translations);
});
