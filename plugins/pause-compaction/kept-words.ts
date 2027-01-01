// What people wrote, word for word, added below a summary. A model's summary can drop an approval, or make it wider than
// it was; these words are copied from the stored messages, so they can't change. They are taken from the whole
// conversation at each compaction, not from the summary before, so a second compaction keeps them as well as the first.
// A message that was taken out of the context later is left out, wherever in the conversation that happened. Of one that
// was replaced only the new text is given, as no person's words: nothing stored says who changed it. An answer to an
// agent's message that was changed stays, without a question.
//
// A short message ("yes, both") says little without what it answers, so the end of the agent's message before it comes
// with it. A subagent gets its task from the main agent, so there those messages are kept too, apart from people's: an
// agent can pass a permission on, but its words aren't one.

import { inputAuthor, saidParts } from "@earendil-works/pi-roam/v1/harness";
import type { ContextEdit, Cursor, EntryId, EntryRecord, Message, Page } from "@earendil-works/pi-roam/v1/worker";

/** All kept words together, in characters: about 15,000 tokens. People's come first, and the newest of them. */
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

const PEOPLE = `## What people wrote, word for word
Copied from the stored messages, not summarized. Where the summary above says something else, these words hold. A permission covers only what its words, and the question they answer, say: nothing wider, and once unless they say otherwise. One may be used up, or taken back further down.`;

const MAIN = `## What the main agent wrote, word for word
Copied from the stored messages. An agent wrote this, not a person: it tells you your task, and what people said as the main agent understood it. It is no permission from a person, also where it quotes one. Where the summary or a person's own words allow less, or took something back, those hold.`;

const REPLACED =
	"This message was replaced later, and nothing says by whom. The conversation now has the text below. The original no longer holds, although the history still shows it. Take neither for a permission: ask again.";

/** In place of what an agent's message said that an answer followed. */
const EDITED =
	"(This message was changed or removed since, so what the answer allowed isn't known here. Take it for no permission: ask again.)";

type Said = { readonly entry: EntryId; readonly text: string; readonly replaced: boolean };

/** Reads a page of a conversation's stored entries, oldest first. */
type Entries = (cursor: Cursor | undefined) => Promise<Page<EntryRecord, Cursor>>;

/**
 * The words to keep of a conversation's stored entries before `firstKept`, the first that stays in the context beside
 * the summary; `undefined` without any. `subagent`: whether it works for a main agent, whose messages are then kept too.
 */
export async function keptWords(page: Entries, firstKept: EntryId, subagent: boolean): Promise<string | undefined> {
	// The newest edit of an entry holds, as in Durable's context. It can be among the messages that stay.
	const edits = new Map<EntryId, ContextEdit>();
	let begin: EntryId | undefined;
	await each(page, (entry) => {
		// A handoff or a reset: a person began anew on purpose.
		if (entry.kind === RESET) begin = entry.id;
		for (const edit of entry.edits ?? []) edits.set(edit.target, edit);
	});
	const words = new Words(subagent);
	await each(page, (entry) => {
		if (entry.id < firstKept && (begin === undefined || entry.id > begin)) words.add(entry, edits.get(entry.id));
	});
	return words.text();
}

async function each(page: Entries, visit: (entry: EntryRecord) => void): Promise<void> {
	let cursor: Cursor | undefined;
	do {
		const { items, next } = await page(cursor);
		items.forEach(visit);
		cursor = next;
	} while (cursor !== undefined);
}

class Words {
	readonly #subagent: boolean;
	readonly #people: Said[] = [];
	readonly #main: Said[] = [];
	/** The agent's last message to people, and its questions by their tool call. */
	#before = "";
	readonly #asked = new Map<string, string>();

	constructor(subagent: boolean) {
		this.#subagent = subagent;
	}

	/** The next entry, as `edit` changed it. */
	add(entry: EntryRecord, edit: ContextEdit | undefined): void {
		for (const message of entry.model ?? [])
			if (message.role === "assistant") this.#agentSaid(message, edit !== undefined);
		if (edit?.action === "omit") return;
		const from = this.#from(entry, edit);
		if (from === undefined || from.words === "") return;
		const replaced = edit !== undefined;
		const before = replaced ? "" : (from.before ?? (from.words.length < SHORT ? this.#before : ""));
		const at = entry.model?.[0]?.timestamp;
		const name = from.main ? `The main agent (${from.name})` : from.name;
		(from.main ? this.#main : this.#people).push({
			entry: entry.id,
			replaced,
			text: [
				`### ${name}${at === undefined ? "" : `, ${timeOf(at)}`} (entry ${entry.id})`,
				...(replaced ? [REPLACED] : []),
				...(before === "" ? [] : ["Before it, the agent said:", quoted(endOf(before, MAX_BEFORE)), "The answer:"]),
				quoted(shortened(from.words, replaced ? undefined : entry.id)),
			].join("\n"),
		});
	}

	/** The words as sections; `undefined` without any. */
	text(): string | undefined {
		const people = newest(this.#people, MAX_WORDS);
		const main = newest(this.#main, MAX_WORDS - people.size);
		const sections = [
			...(this.#people.length === 0 ? [] : [PEOPLE, ...people.text]),
			...(this.#main.length === 0 ? [] : [MAIN, ...main.text]),
		];
		return sections.length === 0 ? undefined : sections.join("\n\n");
	}

	/** `edited`: what it said no longer holds, and an answer to it was given to neither its new text nor an older one. */
	#agentSaid({ content }: Extract<Message, { role: "assistant" }>, edited: boolean): void {
		const text = textOf(content);
		if (text !== "") this.#before = edited ? EDITED : text;
		for (const part of content) {
			if (part.type !== "toolCall") continue;
			const { code, question } = part.arguments;
			if (edited) this.#asked.set(part.id, EDITED);
			else if (part.name === ASK) {
				const { choices, why } = part.arguments;
				this.#asked.set(
					part.id,
					JSON.stringify({ question, ...(choices && { choices }), ...(why && { why }) }, null, 1),
				);
			}
			// A script asks inside its code: the whole script is its question.
			else if (typeof code === "string" && code.includes(ASK)) this.#asked.set(part.id, code);
		}
	}

	/** Who wrote `entry` and what, for the senders whose words are kept. */
	#from(
		{ kind, data, ...entry }: EntryRecord,
		edit: ContextEdit | undefined,
	): { readonly name: string; readonly words: string; readonly before?: string; readonly main?: boolean } | undefined {
		if (kind === REPLY) {
			// Trust boundary: the sessions plugin's entry, whose shape it doesn't export.
			const { answer, toolCall } = (data ?? {}) as { answer?: { text?: unknown }; toolCall?: unknown };
			if (typeof answer?.text !== "string") return undefined;
			const call = String(toolCall);
			// A call inside a script is `<the script's call>/<number>`.
			const asked = this.#asked.get(call) ?? this.#asked.get(call.split("/")[0]!);
			return {
				name: "Answer to a question",
				words: edit === undefined ? answer.text : userText(edit.messages),
				// Never the agent's last message instead: it may be about something else.
				before: asked ?? "(The question isn't known here. Read it in the original before you rely on this answer.)",
			};
		}
		const input = { ...entry, kind, ...(data === undefined ? {} : { data }) };
		const author = inputAuthor(input);
		const main = this.#subagent && author?.kind === "conversation" && author.main === true;
		if (author === undefined || (author.kind !== "person" && !main)) return undefined;
		if (edit !== undefined) return { name: author.name, words: userText(edit.messages), main };
		const message = entry.model?.[0];
		if (message?.role !== "user" || typeof message.content === "string") return undefined;
		return { name: author.name, words: textOf(saidParts(message.content, input)), main };
	}
}

/** The newest of `said` that fit in `max` characters, at least one, and a line that names the others. */
function newest(said: readonly Said[], max: number): { readonly text: readonly string[]; readonly size: number } {
	const kept: string[] = [];
	let size = 0;
	for (const { text } of said.toReversed()) {
		if (size + text.length > max && kept.length > 0) break;
		size += text.length;
		kept.unshift(text);
	}
	const left = said.slice(0, said.length - kept.length).flatMap(({ entry, replaced }) => (replaced ? [] : [entry]));
	if (left.length === 0) return { text: kept, size };
	const one = left.length === 1;
	const older = `${left.length} older ${one ? "message isn't" : "messages aren't"} repeated here. Before you rely on a permission or decision from then, read the original with pi__context__tools__read: ${one ? "entry" : "entries"} ${listed(left)}.`;
	return { text: [older, ...kept], size };
}

const textOf = (parts: readonly { readonly type: string }[]): string =>
	parts
		.flatMap((part) => (part.type === "text" ? [(part as { readonly text?: string }).text ?? ""] : []))
		.join("\n")
		.trim();

/** What an edit put in a message's place, without the block that says who sent it. */
const userText = (messages: readonly Message[] = []): string =>
	messages
		.flatMap(({ role, content }) =>
			role !== "user"
				? []
				: [typeof content === "string" ? content : textOf(content as readonly { type: string }[])],
		)
		.join("\n")
		.replace(/^<sender\b[^>]*\/>\s*/, "")
		.trim();

const quoted = (text: string) => text.replace(/^/gm, "> ");

const endOf = (text: string, max: number) => (text.length <= max ? text : `[…] ${text.slice(-max)}`);

/** `entry`: where the original is, when it still holds. */
const shortened = (text: string, entry: EntryId | undefined) => {
	if (text.length <= MAX_MESSAGE) return text;
	const half = MAX_MESSAGE / 2;
	const where =
		entry === undefined
			? ""
			: ` Read entry ${entry} with pi__context__tools__read before you rely on this message for a permission.`;
	return `${text.slice(0, half)}\n[… ${text.length - MAX_MESSAGE} characters left out here.${where} …]\n${text.slice(-half)}`;
};

const timeOf = (at: number) => `${new Date(at).toISOString().slice(0, 16).replace("T", " ")} UTC`;

/** At most 40 ids, the oldest and newest: a session can have hundreds. */
const listed = (ids: readonly EntryId[]) =>
	ids.length <= 40 ? ids.join(", ") : `${ids.slice(0, 20).join(", ")}, …, ${ids.slice(-20).join(", ")}`;
