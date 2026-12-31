// The settings kind (`notify.settings`): how people are told that a session's agent finished. One in Pi, made with the
// plugin. Data only: every facet imports it.
import {
	arr,
	bool,
	method,
	nul,
	obj,
	opt,
	Server,
	type Static,
	str,
	union,
	WorkspaceId,
} from "@earendil-works/pi-roam/v1";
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

/** A click on a notification of `session`: `id` tells two clicks apart. */
export const Click = obj({ id: str({ max: 100 }), session: WorkspaceId });
export type Click = Static<typeof Click>;

/**
 * The notification clicked just now on the computer Pi runs on (none: `null`). For owners alone: the Pi Roam app there
 * is signed in as one.
 */
export const ClickedSession = notifyPlugin.remote("clicked-session", {
	version: 1,
	params: {},
	hostAddress: () => Server(),
	admission: obj({}),
	state: { click: union([Click, nul()]) },
	methods: {
		/** Asked by the page that will go to the session; answers whether it may: one page does, once. */
		take: method(Click, bool()),
	},
});
