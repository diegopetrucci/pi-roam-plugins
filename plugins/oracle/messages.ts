import { oraclePlugin } from "./plugin.ts";

/** The texts people read. */
export const messages = oraclePlugin.messages({
	en: {
		kindTitle: "Oracle",
		note: "Agents can ask the strongest model of their own provider for a second opinion.",
		hidden: "Disabled here: agents here and below can't ask the oracle.",
		ask: "Ask the oracle",
		search: "Let it search files",
		files: "Let it list files",
		run: "Let it run read-only git and gh commands",
	},
});
