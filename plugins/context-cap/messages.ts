import { contextCapPlugin } from "./plugin.ts";

/** The texts people read. */
export const messages = contextCapPlugin.messages({
	en: {
		kindTitle: "Context cap",
		tickRead: "See the context cap",
		tickEdit: "Change the context cap",
		about: "With this on, Pi compacts a conversation at about the limit below, also on a model that could hold more. Models with a smaller context window aren't affected.",
		enabled: "Cap large models",
		limit: "Limit in tokens",
		limitLine:
			"Compacting starts in the background, about 16,000 tokens before the limit. Pi only waits for it at the limit. The size under the message box is still the model's own.",
		tokens: (count: number) => count.toLocaleString("en-US"),
		hidden: "Disabled here: conversations here and below use each model's whole window.",
	},
});
