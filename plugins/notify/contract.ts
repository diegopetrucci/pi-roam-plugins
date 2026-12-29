// The settings kind (`notify.settings`): how people are told that a session's agent finished. One in Pi, made with the
// plugin. Data only: every facet imports it.
import { arr, bool, method, obj, opt, type Static, str } from "@earendil-works/pi-roam/v1";
import { messages } from "./messages.ts";
import { notifyPlugin } from "./plugin.ts";

const FIELDS = {
	/** A notification of the operating system, on the server's machine. */
	desktop: bool(),
	/** A sound on the server's machine. */
	sound: bool(),
	/** An ntfy topic's address, `""` for none; the server checks it (`isTopic`). */
	ntfy: str({ max: 500 }),
	/** Whether a finished session's notification has the start of its agent's answer. */
	answer: bool(),
};

export const Settings = obj(FIELDS);
export type Settings = Static<typeof Settings>;

export const FIRST_SETTINGS: Settings = { desktop: true, sound: false, ntfy: "", answer: true };

/** The settings to change; the others stay. */
export const SettingsChange = obj({
	desktop: opt(FIELDS.desktop),
	sound: opt(FIELDS.sound),
	ntfy: opt(FIELDS.ntfy),
	answer: opt(FIELDS.answer),
});
export type SettingsChange = Static<typeof SettingsChange>;

export const SettingsKind = notifyPlugin.thing("settings", {
	version: 2,
	seed: { name: "Notifications", input: {} },
	input: obj({}),
	state: { settings: Settings },
	methods: {
		change: method(SettingsChange),
		/** Sends a test through everything that is on; answers what went wrong, one text per failure. */
		test: method(obj({}), arr(str())),
	},
	// Both are Admin's, and people's alone: whoever knows an ntfy topic can read it and write to it.
	ticks: {
		read: { label: messages.message("tickRead"), for: "people", gives: ["settings"] },
		edit: { label: messages.message("tickEdit"), for: "people", gives: ["read", "change", "test"] },
	},
});
