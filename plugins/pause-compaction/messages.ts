// The texts people read.
import { pausePlugin } from "./plugin.ts";

const count = (n: number) => n.toLocaleString("en-US");
const dollars = (n: number) => `${n < 0 ? "-" : ""}$${Math.abs(n).toFixed(2)}`;

export const messages = pausePlugin.messages({
	en: {
		kindTitle: "Pause compaction",
		tickRead: "Read",
		tickUse: "Use",
		tickEdit: "Edit",
		about: "When a long conversation pauses, its older messages are replaced by a summary shortly before the provider's prompt cache expires. Going on later then costs much less. The original messages stay in the conversation, and its agent can search them.",
		on: "Compact in pauses",
		onWhere:
			"For this place and everything in it, project threads and other subagents included. It can't be undone for a conversation already compacted.",
		size: "From",
		sizeWhere: "Shorter conversations are left alone.",
		tokens: (n: number) => `${count(n)} tokens`,
		hidden: "Disabled here: conversations here and below aren't compacted in pauses.",
		noTally: "Nothing was compacted in a pause yet.",
		tally: (n: number, since: string, tokens: number) =>
			n === 0
				? `Since ${since}: no compactions.`
				: `Since ${since}: ${n === 1 ? "1 compaction" : `${count(n)} compactions`} of ${count(tokens)} tokens together.`,
		tallyWentOn: (wentOn: number, n: number) => `${count(wentOn)} of ${count(n)} went on afterwards.`,
		tallyFailed: (n: number) =>
			`${n === 1 ? "1 try" : `${count(n)} tries`} gave no summary, and nothing was compacted then. What ${n === 1 ? "it" : "they"} cost counts as spent.`,
		tallyMoney: (saved: number, spent: number) =>
			`Their next messages cost about ${dollars(saved)} less, for ${dollars(spent)} spent on summaries: ${dollars(saved - spent)} saved. Every later message is cheaper too; that isn't counted.`,
		tallySearches: (n: number) =>
			`Their agents searched older messages ${n === 1 ? "once" : `${count(n)} times`}. Many searches suggest that the summaries leave things out.`,
		tallyPrices: "Estimated from the prices in Pi's model list. With a subscription you don't pay these amounts.",
		reset: "Reset the count",
		compacted: (tokens: number) =>
			`Compacted in a pause, shortly before the prompt cache expired: a summary replaces the older part of about ${count(tokens)} tokens.`,
		compactedCost: (spent: number, without: number) =>
			`It cost about ${dollars(spent)}. Without it, the next message after the cache expires would send all of that again, for about ${dollars(without)}. Now it sends the summary and the most recent messages.`,
		compactedKept: "This can't be undone, but the original messages stay here, and the agent can search them.",
	},
});
