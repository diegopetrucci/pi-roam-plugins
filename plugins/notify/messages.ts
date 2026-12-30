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
		answer: "Show the answer",
		answerWhere:
			"The start of what the agent answered, instead of “Ready for input”. If you use ntfy, its server and anyone who knows the topic can read it.",
		save: "Save",
		test: "Send a test",
		sent: "Sent.",
		nothingOn: "Turn on at least one of these first.",
		openClicked: "Open the session of the notification you clicked? What you haven't saved here may be lost.",
		open: "Open",
		badTopic: "Use the topic's full address, such as https://ntfy.sh/my-secret-topic.",
	},
});
