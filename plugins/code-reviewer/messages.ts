import { codeReviewerPlugin } from "./plugin.ts";

/** The texts people read. */
export const messages = codeReviewerPlugin.messages({
	en: {
		kindTitle: "Code reviewer",
		note: "Agents can ask a strong model of another family to review a change.",
		hidden: "Disabled here: agents here and below can't ask the code reviewer.",
		review: "Ask for a review",
		search: "Let it search files",
		files: "Let it list files",
		run: "Let it run read-only git and gh commands",
	},
});
