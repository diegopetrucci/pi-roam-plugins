// The stored settings: one document, as there is one settings thing. Server code of this plugin only: it checks no caller.
import { type FacetHost, invalid, method, type PiRoamPrincipal } from "@earendil-works/pi-roam/v1";
import { isTopic } from "./channels.ts";
import { FIRST_SETTINGS, Settings, SettingsChange } from "./contract.ts";
import { messages } from "./messages.ts";
import { notifyPlugin } from "./plugin.ts";

const Stored = notifyPlugin.document("settings", {
	schema: Settings,
	version: 2,
	persist: true,
	checkpointWhen: () => true,
	initial: () => FIRST_SETTINGS,
	// Version 1 had no `answer`: it is on for everyone.
	migrate: (old) => ({ ...(old as Omit<Settings, "answer">), answer: true }),
});

export const SettingsStore = notifyPlugin.local("store", {
	version: 2,
	params: {},
	members: { settings: Settings, change: method(SettingsChange) },
});

export function serveStore(host: FacetHost<PiRoamPrincipal>): void {
	host.serve(SettingsStore, (_params, self) => {
		const stored = self.document(Stored);
		return {
			settings: self.derive([stored], ([settings]) => settings),
			change: async (change, ctx) => {
				if (change.ntfy !== undefined && change.ntfy !== "" && !isTopic(change.ntfy)) {
					throw invalid("args", "notify: not an ntfy topic's address", { message: messages.message("badTopic") });
				}
				await stored.change((draft) => void Object.assign(draft, change), ctx);
				return null;
			},
		};
	});
}
