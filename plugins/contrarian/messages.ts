import { contrarianPlugin } from "./plugin.ts";

/** The texts people read. */
export const messages = contrarianPlugin.messages({
	en: {
		kindTitle: "Contrarian",
		note: "Agents can ask a strong model of another family to argue against a plan or conclusion.",
		hidden: "Disabled here: agents here and below can't ask the contrarian.",
		ask: "Ask the contrarian",
		search: "Let it search files",
		files: "Let it list files",
		run: "Let it run read-only git and gh commands",
	},
});
