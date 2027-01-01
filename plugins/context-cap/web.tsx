import { defineFacet, Translations } from "@earendil-works/pi-roam/v1";
import { CompressIcon, thingPage } from "@earendil-works/pi-roam/v1/web";
import { CapKind } from "./contract.ts";
import { messages } from "./messages.ts";
import { CapMake, SETTINGS_READ, SettingsPart } from "./settings-part.tsx";

export default defineFacet((_host, self) => {
	thingPage(self, CapKind, {
		title: messages.message("kindTitle"),
		icon: CompressIcon,
		views: [],
		configuration: true,
		make: { component: CapMake },
		settings: { component: SettingsPart, read: SETTINGS_READ },
		hiddenLine: messages.message("hidden"),
	});
	self.contribute(Translations, messages.translations);
});
