// The texts people read.
import { notifyPlugin } from "./plugin.ts";

export const messages = notifyPlugin.messages({
	en: {
		kindTitle: "Notifications",
		tickRead: "Read",
		tickEdit: "Edit",
		about: "Sent when an agent finishes or fails, not when you stop it.",
		desktop: "Desktop notification",
		desktopWhere: "On the computer Pi runs on.",
		sound: "Sound",
		ntfy: "ntfy topic",
		ntfyWhere: "For your phone: the topic's full address. Leave it empty to turn this off.",
		save: "Save",
		test: "Send a test",
		sent: "Sent.",
		nothingOn: "Turn on at least one of these first.",
		badTopic: "Use the topic's full address, such as https://ntfy.sh/my-secret-topic.",
	},
});
