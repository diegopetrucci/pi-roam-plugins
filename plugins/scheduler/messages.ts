// The texts people read.
import { schedulerPlugin } from "./plugin.ts";

export const messages = schedulerPlugin.messages({
	en: {
		kindTitle: "Schedule",
		view: "Schedule",
		tickRead: "Read",
		tickEdit: "Edit",
		prompt: "Prompt",
		time: "Time (24-hour, HH:MM)",
		days: "Days",
		timeZone: "Time zone",
		on: "On",
		save: "Save",
		runNow: "Run now",
		next: (when: string) => `Next run: ${when}`,
		off: "Off: no run is planned.",
		lastSent: (when: string) => `Last run: sent ${when}`,
		lastFailed: (when: string, problem: string) => `Last run failed ${when}: ${problem}`,
		incomplete: "Fill in the prompt, a time such as 08:30, the time zone and at least one day.",
		needsSession: "A schedule can only be made in a session.",
		badTimeZone: "This time zone isn't known. Use a name such as Europe/Rome.",
	},
});
