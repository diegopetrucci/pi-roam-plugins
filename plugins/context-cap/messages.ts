import { contextCapPlugin } from "./plugin.ts";

/** The texts people read. */
export const messages = contextCapPlugin.messages({
	en: {
		kindTitle: "Context cap",
		tickRead: "See the context cap",
		tickEdit: "Change the context cap",
		about: "On a model with a larger context window than this limit, Pi compacts a conversation as if the window ended at the limit. Other models aren't affected.",
		enabled: "Cap large models",
		limit: "Limit",
		limitLine:
			"Compacting starts in the background about 50,000 tokens below it. The size shown under a message is still the model's own.",
		tokens: (count: number) => `${count.toLocaleString("en-US")} tokens`,
		hidden: "Disabled here: conversations here and below use each model's whole window.",
	},
});
