import { defineFacet } from "@earendil-works/pi-roam/v1";
import { ServerRuntime, thingServer } from "@earendil-works/pi-roam/v1/server";
import { deliver } from "./channels.ts";
import { serveClicks } from "./clicks.ts";
import { SettingsKind } from "./contract.ts";
import { SettingsStore, serveStore } from "./store.ts";
import { serveWatcher } from "./watcher.ts";

export default defineFacet((host) => {
	serveStore(host);
	serveWatcher(host);
	serveClicks(host);
	thingServer(host, SettingsKind, {
		implement: ({ self }) => {
			const store = self.get(SettingsStore, {});
			const runtime = self.registry(ServerRuntime);
			return {
				settings: () => store.settings,
				change: (change, ctx) => store.change(change, ctx),
				test: async () =>
					deliver(
						store.settings.value,
						() => ({ title: "Pi", body: "This is a test.", failed: false }),
						runtime.value.cacheDir,
					),
			};
		},
	});
});
