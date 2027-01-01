import { defineFacet, Translations } from "@earendil-works/pi-roam/v1";
import { CompressIcon, thingPage } from "@earendil-works/pi-roam/v1/web";
import { entryRenderer } from "@earendil-works/pi-roam/v1/web/transcript";
import { CompactedLine } from "./compacted-line.tsx";
import { CompactedEntry, SettingsKind } from "./contract.ts";
import { messages } from "./messages.ts";
import { SETTINGS_READ, SettingsMake, SettingsPart } from "./settings-part.tsx";

export default defineFacet((_host, self) => {
	thingPage(self, SettingsKind, {
		title: messages.message("kindTitle"),
		icon: CompressIcon,
		views: [],
		configuration: true,
		make: { component: SettingsMake },
		settings: { component: SettingsPart, read: SETTINGS_READ },
		hiddenLine: messages.message("hidden"),
	});
	entryRenderer(self, CompactedEntry, ({ entry }) => <CompactedLine {...entry.data} />);
	self.contribute(Translations, messages.translations);
});
