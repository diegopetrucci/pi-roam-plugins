// What people wrote, word for word, added below a summary. A model's summary can drop an approval, or make it wider than
// it was; these words are copied from the stored messages, so they can't change. They are taken from the whole
// conversation at each compaction, not from the summary before, so a second compaction keeps them as well as the first.
//
// A short message ("yes, both") says little without what it answers, so the end of the agent's message before it comes
// with it. A subagent hears people through the main agent, so there the main agent's messages are kept too.

import { inputAuthor, saidParts } from "@earendil-works/pi-roam/v1/harness";
import type { EntryRecord, Message } from "@earendil-works/pi-roam/v1/worker";

/** All kept words together, in characters: about 15,000 tokens. The newest come first when they don't fit. */
export const MAX_WORDS = 60_000;
/** One message: a longer one (a pasted log) keeps its start and its end. */
export const MAX_MESSAGE = 8_000;
/** A message shorter than this comes with the end of what the agent said before it. */
const SHORT = 400;
/** How much of that. */
const MAX_BEFORE = 1_500;

const RESET = "pi.reset";
const REPLY = "pi.things.reply";
const ASK = "pi__things__workspace__ask";

const INTRO = `## What people wrote, word for word
Copied from the stored messages, not summarized. Where the summary above says something else, these words hold. A permission covers only what its words, and the question they answer, say: nothing wider, and once unless they say otherwise. One may be used up, or taken back further down.`;

type Said = { readonly entry: number; readonly text: string };

/** Collects the words to keep from a conversation's entries, given oldest first (`add`), and writes them (`text`). */
export class KeptWords {
	readonly #subagent: boolean;
	#said: Said[] = [];
	/** The agent's last message to people, and its last questions by their tool call. */
	#before = "";
	readonly #asked = new Map<string, string>();

	/** `subagent`: whether the conversation works for another, whose messages are then kept too. */
	constructor(subagent: boolean) {
		this.#subagent = subagent;
	}

	add(entry: EntryRecord): void {
		// A handoff or a reset: a person began anew on purpose.
		if (entry.kind === RESET) {
			this.#said = [];
			this.#before = "";
			return;
		}
		// Taken out of the context by an edit: it isn't brought back.
		const gone = new Set((entry.edits ?? []).map(({ target }) => Number(target)));
		if (gone.size > 0) this.#said = this.#said.filter((said) => !gone.has(said.entry));
		const message = entry.model?.[0];
		if (message?.role === "assistant") this.#agentSaid(message);
		const from = this.#from(entry, message);
		if (from === undefined || from.words === "") return;
		const before = from.before ?? (from.words.length < SHORT ? this.#before : "");
		this.#said.push({
			entry: Number(entry.id),
			text: [
				`### ${from.name}${message?.timestamp === undefined ? "" : `, ${timeOf(message.timestamp)}`} (entry ${entry.id})`,
				...(before === "" ? [] : ["Before it, the agent said:", quoted(endOf(before, MAX_BEFORE)), "The answer:"]),
				quoted(shortened(from.words, Number(entry.id))),
			].join("\n"),
		});
	}

	/** The words as a section; `undefined` without any. */
	text(): string | undefined {
		if (this.#said.length === 0) return undefined;
		const kept: Said[] = [];
		let size = 0;
		for (const said of this.#said.toReversed()) {
			size += said.text.length;
			if (size > MAX_WORDS && kept.length > 0) break;
			kept.unshift(said);
		}
		const left = this.#said.slice(0, this.#said.length - kept.length).map(({ entry }) => entry);
		const older =
			left.length === 0
				? []
				: [
						`${left.length} older ${left.length === 1 ? "message isn't" : "messages aren't"} repeated here. Before you rely on a permission or decision from then, read the original with pi__context__tools__read: ${left.length === 1 ? "entry" : "entries"} ${listed(left)}.`,
					];
		return [INTRO, ...older, ...kept.map(({ text }) => text)].join("\n\n");
	}

	#agentSaid({ content }: Extract<Message, { role: "assistant" }>): void {
		const text = textOf(content);
		if (text !== "") this.#before = text;
		for (const part of content) {
			if (part.type !== "toolCall") continue;
			const args = JSON.stringify(part.arguments);
			// A script's call asks inside its code: the whole script is its question.
			if (!args.includes(ASK)) continue;
			this.#asked.set(part.id, typeof part.arguments.code === "string" ? part.arguments.code : args);
		}
	}

	/** Who wrote `entry` and what, for the senders whose words are kept. */
	#from(
		{ kind, data, ...entry }: EntryRecord,
		message: Message | undefined,
	): { readonly name: string; readonly words: string; readonly before?: string } | undefined {
		if (kind === REPLY) {
			// Trust boundary: the sessions plugin's entry, whose shape it doesn't export.
			const { answer, toolCall } = (data ?? {}) as {
				answer?: { text?: unknown };
				toolCall?: unknown;
			};
			if (typeof answer?.text !== "string") return undefined;
			const asked = this.#asked.get(String(toolCall).split("/")[0]!);
			return { name: "Answer to a question", words: answer.text, ...(asked && { before: asked }) };
		}
		const input = { ...entry, kind, ...(data === undefined ? {} : { data }) };
		const author = inputAuthor(input);
		const kept =
			author?.kind === "person" || (this.#subagent && author?.kind === "conversation" && author.main === true);
		if (!kept || author === undefined || message?.role !== "user" || typeof message.content === "string")
			return undefined;
		return { name: author.name, words: textOf(saidParts(message.content, input)) };
	}
}

const textOf = (parts: readonly { readonly type: string }[]): string =>
	parts
		.flatMap((part) => (part.type === "text" ? [(part as { readonly text?: string }).text ?? ""] : []))
		.join("\n")
		.trim();

const quoted = (text: string) => text.replace(/^/gm, "> ");

const endOf = (text: string, max: number) => (text.length <= max ? text : `[…] ${text.slice(-max)}`);

const shortened = (text: string, entry: number) => {
	if (text.length <= MAX_MESSAGE) return text;
	const half = MAX_MESSAGE / 2;
	return `${text.slice(0, half)}\n[… ${text.length - MAX_MESSAGE} characters left out here. Read entry ${entry} with pi__context__tools__read before you rely on this message for a permission. …]\n${text.slice(-half)}`;
};

const timeOf = (at: number) => `${new Date(at).toISOString().slice(0, 16).replace("T", " ")} UTC`;

/** At most 40 ids, the oldest and newest: a session can have hundreds. */
const listed = (ids: readonly number[]) =>
	ids.length <= 40 ? ids.join(", ") : `${ids.slice(0, 20).join(", ")}, …, ${ids.slice(-20).join(", ")}`;
