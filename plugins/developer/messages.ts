import { developerPlugin } from "./plugin.ts";

/** The texts people read. */
export const messages = developerPlugin.messages({
	en: {
		kindTitle: "Developer",
		note: "Agents can hand a task to a subagent that changes files and runs commands.",
		hidden: "Disabled here: agents here and below can't hand tasks to the developer.",
		implement: "Hand it a task",
		write: "Let it write files in its folder",
		edit: "Let it edit files in its folder",
	},
});
