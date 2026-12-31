import { gnosisPlugin } from "./plugin.ts";

/** The texts people read. */
export const messages = gnosisPlugin.messages({
	en: {
		kindTitle: "Gnosis",
		note: "In a project with a .gnosis folder, agents look up its entries before they change something, and record decisions. This needs the gn command on the machine they work on.",
		hidden: "Disabled here: agents here and below don't use gnosis.",
		search: "Search entries",
		searchLine: "Without this, agents aren't told that a project has entries.",
		show: "Read whole entries",
		latest: "List the newest entries",
		topics: "List topics",
		write: "Record entries",
	},
});
