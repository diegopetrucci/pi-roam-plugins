// The settings kind (`context-cap.settings`): whether large models are capped, and where. One per place; the nearest
// applies. Data only: every facet imports it.
import { bool, editor, int, method, obj, opt, type Static, viewer } from "@earendil-works/pi-roam/v1";
import { messages } from "./messages.ts";
import { contextCapPlugin } from "./plugin.ts";

/** The limits people pick from, in tokens. */
export const LIMITS = [200_000, 250_000, 300_000, 350_000, 400_000, 500_000, 750_000] as const;

const FIELDS = {
	enabled: bool(),
	/** How many tokens a conversation may hold. Not lower: an agent's prompt and what a compaction keeps must fit well below it. */
	limit: int({ min: LIMITS[0], max: 10_000_000 }),
};

export const Cap = obj(FIELDS);
export type Cap = Static<typeof Cap>;

export const FIRST_CAP: Cap = { enabled: true, limit: 400_000 };

/** The settings to change; the others stay. */
export const CapChange = obj({ enabled: opt(FIELDS.enabled), limit: opt(FIELDS.limit) });
export type CapChange = Static<typeof CapChange>;

export const CapKind = contextCapPlugin.thing("settings", {
	version: 1,
	// People's alone: an agent shouldn't decide how much of a conversation it keeps.
	make: { atLeast: editor, for: "people" },
	override: true,
	seed: { name: "Context cap", input: {} },
	input: CapChange,
	state: { cap: Cap },
	methods: { change: method(CapChange) },
	ticks: {
		read: { label: messages.message("tickRead"), gives: ["cap"], atLeast: viewer },
		edit: { label: messages.message("tickEdit"), for: "people", gives: ["read", "change"], atLeast: editor },
	},
});
