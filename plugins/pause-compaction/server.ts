import { defineFacet, epochNow } from "@earendil-works/pi-roam/v1";
import { thingServer } from "@earendil-works/pi-roam/v1/server";
import { FIRST_SETTINGS, NO_TALLY, Settings, SettingsKind, Tally } from "./contract.ts";
import { pausePlugin } from "./plugin.ts";

const Stored = pausePlugin.thingValue(SettingsKind, "stored", {
	version: 1,
	schema: Settings,
	empty: FIRST_SETTINGS,
});
const StoredTally = pausePlugin.thingValue(SettingsKind, "tally", { version: 1, schema: Tally, empty: NO_TALLY });

export default defineFacet((host) => {
	thingServer(host, SettingsKind, {
		values: [Stored, StoredTally],
		implement: ({ thing, self }) => {
			const settings = Stored.at(self, thing);
			const tally = StoredTally.at(self, thing);
			return {
				settings: () => settings.value,
				tally: () => tally.value,
				change: async (change, ctx) => {
					await settings.update((now) => ({ ...now, ...change }), ctx);
					return null;
				},
				reset: async (_args, ctx) => {
					await tally.update(({ period }) => ({ ...NO_TALLY, period: period + 1 }), ctx);
					return null;
				},
				count: async ({ period, ...counted }, ctx) => {
					await tally.update((now) => {
						if (now.period !== period) return now;
						const sum = { ...now, since: now.since === 0 ? epochNow() : now.since };
						// Casts: the keys of a closed object with number fields.
						for (const [key, by] of Object.entries(counted)) sum[key as keyof Tally] += by as number;
						return sum;
					}, ctx);
					return null;
				},
			};
		},
		making: async ({ thing, input }, ctx) => {
			await Stored.start(thing, { ...FIRST_SETTINGS, ...input }, ctx);
		},
	});
});
