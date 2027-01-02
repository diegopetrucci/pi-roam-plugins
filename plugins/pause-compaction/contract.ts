// The settings kind (`pause-compaction.settings`): whether long conversations are compacted in a pause, from which size,
// and what that came to so far. The nearest one applies. People change it; agents only follow it and count.
import { admin, bool, editor, int, method, num, obj, opt, type Static, viewer } from "@earendil-works/pi-roam/v1";
import { messages } from "./messages.ts";
import { pausePlugin } from "./plugin.ts";

/** From how many tokens a conversation is compacted in a pause. */
export const Tokens = int({ min: 50_000, max: 2_000_000 });

const FIELDS = { on: bool(), tokens: Tokens };

export const Settings = obj(FIELDS);
export type Settings = Static<typeof Settings>;

export const FIRST_SETTINGS: Settings = { on: true, tokens: 200_000 };

/** The settings to change; the others stay. */
export const SettingsChange = obj({ on: opt(FIELDS.on), tokens: opt(FIELDS.tokens) });
export type SettingsChange = Static<typeof SettingsChange>;

/** What compacting in pauses came to. Money is at the prices in Pi's model list. */
const TALLY = {
	/** Compactions made, and the tokens those conversations had before. */
	compactions: int({ min: 0 }),
	tokens: int({ min: 0 }),
	/** Tries that gave no summary, so that nothing was compacted. */
	failed: int({ min: 0 }),
	/** What the summaries cost, those of failed tries too. */
	spent: num({ min: 0 }),
	/** Compacted conversations that went on, and what their next message cost less than without (below 0: more). */
	wentOn: int({ min: 0 }),
	saved: num(),
	/** Searches in older messages by agents whose conversation was compacted: a sign that a summary lacked something. */
	searches: int({ min: 0 }),
};

/**
 * `since`: when the counting began, in milliseconds since the epoch; 0 before the first count. `period`: how often it
 * was reset.
 */
export const Tally = obj({ ...TALLY, since: num(), period: int({ min: 0 }) });
export type Tally = Static<typeof Tally>;

export const NO_TALLY: Tally = {
	compactions: 0,
	tokens: 0,
	failed: 0,
	spent: 0,
	wentOn: 0,
	saved: 0,
	searches: 0,
	since: 0,
	period: 0,
};

/** What to add to the tally, if it still counts the `period` this belongs to: a reset leaves the past out for good. */
export const Counted = obj({
	period: int({ min: 0 }),
	compactions: opt(TALLY.compactions),
	tokens: opt(TALLY.tokens),
	failed: opt(TALLY.failed),
	spent: opt(TALLY.spent),
	wentOn: opt(TALLY.wentOn),
	saved: opt(TALLY.saved),
	searches: opt(TALLY.searches),
});
export type Counted = Static<typeof Counted>;

export const SettingsKind = pausePlugin.thing("settings", {
	version: 1,
	override: true,
	make: { atLeast: editor, for: "people" },
	// Disable here turns it off, which agents may not do with less.
	placeAtLeast: { people: editor, agents: admin },
	state: { settings: Settings, tally: Tally },
	methods: {
		change: method(SettingsChange),
		/** Starts the tally anew. */
		reset: method(obj({})),
		count: method(Counted),
	},
	ticks: {
		read: { label: messages.message("tickRead"), gives: ["settings", "tally"], atLeast: viewer },
		use: { label: messages.message("tickUse"), for: "agents", gives: ["read", "count"], atLeast: viewer },
		edit: {
			label: messages.message("tickEdit"),
			for: "people",
			gives: ["read", "change", "reset"],
			atLeast: editor,
		},
	},
	input: SettingsChange,
	seed: { name: "Pause compaction", input: {} },
});

/** A compaction in a pause, as the transcript tells people about it. Its shape is stored: a change needs a new kind. */
export type Compacted = {
	/** The conversation's size before. */
	readonly tokens: number;
	/**
	 * What the summary cost, and what the next message would have cost without it; left out without known prices. What it
	 * costs now is known only once it was answered (`results.ts` counts it then).
	 */
	readonly spent?: number;
	readonly without?: number;
};

export const CompactedEntry = pausePlugin.entry<Compacted>("compacted");
