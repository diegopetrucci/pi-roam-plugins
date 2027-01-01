import { defineFacet } from "@earendil-works/pi-roam/v1";
import { thingServer } from "@earendil-works/pi-roam/v1/server";
import { Cap, CapKind, FIRST_CAP } from "./contract.ts";
import { contextCapPlugin } from "./plugin.ts";

const CapValue = contextCapPlugin.thingValue(CapKind, "cap", { version: 1, schema: Cap, empty: FIRST_CAP });

export default defineFacet((host) =>
	thingServer(host, CapKind, {
		values: [CapValue],
		implement: ({ thing, self }) => {
			const value = CapValue.at(self, thing);
			return {
				cap: () => value.value,
				change: async ({ enabled, limit }, ctx) => {
					await value.update((now) => ({ enabled: enabled ?? now.enabled, limit: limit ?? now.limit }), ctx);
					return null;
				},
			};
		},
		making: async ({ thing, input }, ctx) => {
			await CapValue.start(
				thing,
				{ enabled: input.enabled ?? FIRST_CAP.enabled, limit: input.limit ?? FIRST_CAP.limit },
				ctx,
			);
		},
	}),
);
