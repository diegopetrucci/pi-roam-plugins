// Text for a notification: what anyone wrote, made safe and short, and an answer's Markdown made plain. It turns answers
// into the same words as the pi extension `notify` (github.com/diegopetrucci/pi-extensions), so a change here belongs
// there too. The text may be made to do harm or to take long: every pattern here takes about as long as its text is.

// A terminal's OSC and other string sequences with their content, then CSI sequences, then two-character ones.
const TERMINAL_SEQUENCE =
	// biome-ignore lint/suspicious/noControlCharactersInRegex: they are what it takes out.
	/(?:\x1b[\]PX^_]|[\x90\x98\x9d-\x9f])[^\x07\x1b\x9c\n]*(?:\x07|\x1b\\|\x9c)?|(?:\x1b\[|\x9b)[0-?]*[ -/]*[@-~]?|\x1b[ -/]*[0-~]?/g;

// Zero-width characters except the joiners that emoji and some scripts need, and the controls that can make a text read
// differently from what it is.
const INVISIBLE =
	/[\u00ad\u061c\u180e\u200b\u200e\u200f\u202a-\u202e\u2060-\u206f\ufeff\ufff9-\ufffb]|\p{Cs}|\p{Noncharacter_Code_Point}/gu;

/** `text` without terminal sequences, control characters and invisible ones, its line breaks kept. */
function stripControls(text: string): string {
	return text
		.replace(TERMINAL_SEQUENCE, "")
		.replace(/\r\n?|[\v\f\u0085\u2028\u2029]/g, "\n")
		.replace(/[^\P{Cc}\n]/gu, " ")
		.replace(INVISIBLE, "");
}

const spaced = (text: string): string => text.replace(/\s+/g, " ").trim();

const characters = new Intl.Segmenter();

/** The start of `text`, at most `max` UTF-16 units: what a person sees as one character (an emoji) stays whole. */
function cutAtCharacter(text: string, max: number): string {
	return text.length <= max ? text : text.slice(0, characters.segment(text).containing(max)!.index);
}

function truncate(text: string, max: number): string {
	if (text.length <= max) return text;
	let cut = cutAtCharacter(text, max - 1);
	if (text[cut.length] !== " ") {
		const space = cut.lastIndexOf(" ");
		// A last word longer than half of it, such as an address or a text without spaces, is cut inside.
		if (space > max / 2) cut = cut.slice(0, space);
	}
	cut = cut.replace(/[\s.,;:•–—-]+$/u, "");
	return cut && `${cut}…`;
}

/** `text` on one line of at most `max` UTF-16 units, cut after a word, without anything a notification can't show. */
export const oneLine = (text: string, max: number): string => truncate(spaced(stripControls(text)), max);

const CODE_SPAN = /(?<!`)(`+)(?!`)(.+?)(?<!`)\1(?!`)/g;
const ESCAPED = /\\([!-/:-@[-`{-~])/g;
const COMMENT = /<!--[\s\S]*?--!?>/g;
const COMMENT_END = /--!?>/;
const TAG =
	/<\/?(?:a|b|br|code|details|div|em|hr|i|img|kbd|li|ol|p|pre|span|strong|sub|summary|sup|u|ul)(?:\s[^<>]*)?\/?>/gi;

/** Whether an HTML comment starts on `line` and doesn't end there. */
const opensComment = (line: string): boolean =>
	line.includes("<!--") && line.replace(CODE_SPAN, "").replace(ESCAPED, "").replace(COMMENT, "").includes("<!--");

/** `markdown`, of one line, without its marks: a link keeps its text, code everything in it. */
function plainInline(markdown: string): string {
	// Control characters are gone by now: NUL marks what the later patterns must leave alone.
	const kept: string[] = [];
	const keep = (text: string) => `\0${kept.push(text) - 1}\0`;
	return markdown
		.replace(CODE_SPAN, (_all, _ticks, code: string) => keep(code.trim()))
		.replace(ESCAPED, (_all, character: string) => keep(character))
		.replace(COMMENT, "")
		.replace(/<!--.*/, "")
		.replace(/<((?:https?:\/\/|mailto:)[^\s<>]+)>/g, (_all, address: string) => keep(address))
		.replace(TAG, " ")
		.replace(/\[\^[^[\]]*\]/g, "")
		.replace(/!?\[([^[\]]*)\](?:\((?:[^()]|\([^()]*\))*(?:\)|$)|\[[^[\]]*\])/g, "$1")
		.replace(/~~(?=\S)(.+?)(?<=\S)~~/g, "$1")
		.replace(/\*\*(?=\S)(.+?)(?<=\S)\*\*/g, "$1")
		.replace(/(?<![\p{L}\p{N}_])__(?=\S)(.+?)(?<=\S)__(?![\p{L}\p{N}_])/gu, "$1")
		.replace(/(?<![\w*])\*(?=[^\s*])(.+?)(?<=[^\s*])\*(?![\w*])/g, "$1")
		.replace(/(?<![\p{L}\p{N}_])_(?=[^\s_])(.+?)(?<=[^\s_])_(?![\p{L}\p{N}_])/gu, "$1")
		.replace(/\0(\d+)\0/g, (_all, index) => kept[Number(index)]!);
}

function plainLine(line: string): string {
	// A rule, a heading's underline, a link's address.
	if (/^([-*_])(?:\s*\1){2,}$/.test(line) || /^(?:=+|--)$/.test(line) || /^\[[^\]]+\]:\s/.test(line)) return "";
	if (line.startsWith("|")) {
		if (/^[\s|:-]+$/.test(line)) return "";
		const cells = line.split("|").map((cell) => cell.trim());
		return plainInline(cells.filter((cell) => cell !== "").join(", "));
	}
	// A line of nothing but bold words is a heading too.
	const heading = /^#{1,6}\s+(.*?)(?:\s+#+)?$/.exec(line)?.[1] ?? /^\*\*[^*]+\*\*$/.exec(line)?.[0];
	if (heading !== undefined) {
		const text = plainInline(heading).trim();
		return /[\p{L}\p{N}`)\]"']$/u.test(text) ? `${text}:` : text;
	}
	const item = /^[-*+]\s+(?:\[[ xX]\]\s+)?(.*)$/.exec(line)?.[1];
	return item === undefined ? plainInline(line) : `• ${plainInline(item)}`;
}

/** The most of one line that is read, in UTF-16 units. */
const LINE_MAX = 4_000;

/**
 * The words `markdown` starts with, on one line of at most `max` UTF-16 units; `""` for none. Code blocks count only
 * when there is nothing else.
 */
export function plainExcerpt(markdown: string, max: number): string {
	let prose = "";
	let code = "";
	let fence: string | undefined;
	let inComment = false;
	for (const raw of stripControls(markdown).split("\n")) {
		let whole = raw;
		if (inComment) {
			const end = COMMENT_END.exec(raw);
			if (end === null) continue;
			whole = raw.slice(end.index + end[0].length);
			inComment = false;
		}
		// Indentation and a quote's marks.
		whole = whole.replace(/^[\s>]+/, "");
		const read = cutAtCharacter(whole, LINE_MAX);
		const line = read.trimEnd();
		const marker = /^(?:`{3,}|~{3,})/.exec(line)?.[0];
		if (fence !== undefined) {
			if (marker?.startsWith(fence) && marker === line) fence = undefined;
			else if (code.length <= max) code += ` ${line}`;
		} else if (marker !== undefined && !line.slice(marker.length).includes("`")) {
			fence = marker;
		} else {
			const text = spaced(plainLine(line));
			if (text !== "") prose += `${prose && " "}${text}`;
			if (prose.length > max) break;
			inComment = opensComment(line) && !COMMENT_END.test(whole.slice(read.length));
		}
	}
	return truncate(prose || spaced(code), max);
}
