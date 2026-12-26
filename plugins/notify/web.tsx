// The settings on the page: the kind's title and icon, its Settings part and its texts.
import { NotificationsIcon } from "@earendil-works/elanor-icons-react/notifications";
import { defineFacet, Translations } from "@earendil-works/pi-roam/v1";
import { thingPage } from "@earendil-works/pi-roam/v1/web";
import { SettingsKind } from "./contract.ts";
import { messages } from "./messages.ts";
import { SETTINGS_READ, SettingsPart } from "./settings-part.tsx";

export default defineFacet((_host, self) => {
	thingPage(self, SettingsKind, {
		title: messages.message("kindTitle"),
		icon: NotificationsIcon,
		views: [],
		configuration: true,
		settings: { component: SettingsPart, read: SETTINGS_READ },
	});
	self.contribute(Translations, messages.translations);
});
