import { gnosisPlugin } from "./plugin.ts";

/** The texts people read. */
export const messages = gnosisPlugin.messages({
	en: {
		kindTitle: "Gnosis",
		note: "In a project with a .gnosis folder, agents follow gnosis's own guidance: they look up its entries before they change something, record decisions and keep the entries up to date. This needs the gn command on the machine they work on.",
		hidden: "Disabled here: agents here and below don't use gnosis.",
		help: "Read gnosis's guidance",
		helpLine: "Without this, agents aren't told that a project has entries.",
		search: "Search entries",
		show: "Read whole entries",
		latest: "List the newest entries",
		topics: "List topics",
		write: "Record entries",
		edit: "Change entries",
		verify: "Mark entries as still accurate",
		rm: "Remove entries",
	},
});
