// Text for a notification: what anyone wrote, made safe and short, and an answer's Markdown made plain. It turns answers
// into the same words as the pi extension `notify` (github.com/diegopetrucci/pi-extensions), so a change here belongs
// there too: extensions/notify/notification-text.ts, last matched at its commit 9f5fc38 (#420), with #422. The text may be
// made to do harm or to take long: every pattern here takes about as long as its text is.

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

/** An HTML tag; the group holds the name of one that starts a new line or block. */
const TAG =
	/<\/?(?:(br|details|div|hr|li|ol|p|pre|summary|ul)|a|b|code|em|i|img|kbd|span|strong|sub|sup|u)(?:\s[^<>]*)?\/?>/gi;

/**
 * `line` without its HTML comments, also one that started on an earlier line or goes on after this one. Outside a
 * comment, a `<!--` in code or after a backslash is text; inside one, only its end counts. It reads the line once.
 */
function removeComments(line: string, startsInComment: boolean): { text: string; inComment: boolean } {
	let inComment = startsInComment;
	if (!inComment && !line.includes("<!--")) return { text: line, inComment };
	const lastTicks = new Map<number, number>();
	for (const { 0: ticks, index } of line.matchAll(/`+/g)) lastTicks.set(ticks.length, index);
	const commentEnd = /--!?>/g;
	const mark = /<!--|\\[!-~]|`+/g;
	let text = "";
	let position = 0;
	while (true) {
		if (inComment) {
			if (commentEnd.exec(line) === null) return { text, inComment };
			inComment = false;
			position = mark.lastIndex = commentEnd.lastIndex;
		}
		const found = mark.exec(line);
		if (found === null) return { text: text + line.slice(position), inComment };
		if (found[0] === "<!--") {
			text += line.slice(position, found.index);
			inComment = true;
			// `<!-->` is a whole comment: its end may share the dashes.
			commentEnd.lastIndex = found.index + 2;
		} else if (found[0].startsWith("`")) {
			const ticks = found[0].length;
			if ((lastTicks.get(ticks) ?? -1) <= found.index) continue;
			// Code goes on to the next run of as many backticks, and there is one.
			while (true) {
				const next = /`+/g;
				next.lastIndex = mark.lastIndex;
				const run = next.exec(line)!;
				mark.lastIndex = next.lastIndex;
				if (run[0].length === ticks) break;
			}
		}
	}
}

/**
 * `text` with its inline links made simple. "unwrap" puts a link that goes over several lines on one, before the text is
 * read line by line; "label" leaves of each link its text only, once code is out of the way.
 */
function inlineLinks(text: string, mode: "unwrap" | "label"): string {
	if (!text.includes("](") || (mode === "unwrap" && !text.includes("\n"))) return text;
	// Escapes and pairs of brackets are found once, so many unfinished links don't take long either.
	const pairs = new Map<number, number>();
	const open: number[] = [];
	for (const { 0: mark, index } of text.matchAll(/\\[\\()]|[()\n]/g)) {
		if (mark.startsWith("\\")) pairs.set(index, index + 1);
		else if (mark === "\n") open.length = 0;
		else if (mark === "(") open.push(index);
		else if (open.length > 0) pairs.set(open.pop()!, index);
	}

	const opening = /!?\[([^[\]\n]*)\]\( *(?:\n *)?/g;
	const angleAddress = /<(?:\\[^\n]|[^<>\\\n])*>/y;
	const ending =
		/(?:(?: +| *\n *)(?:"(?:\\[^\n]|[^"\\\n])*"|'(?:\\[^\n]|[^'\\\n])*'|\((?:\\[^\n]|[^()\\\n])*\)))? *(?:\n *)?\)/y;

	/** Where the link ends whose address starts at `start`; undefined for no link. */
	function linkEnd(start: number): number | undefined {
		if (mode === "unwrap" && (text[start] === ")" || text[start] === "\n")) return undefined;
		angleAddress.lastIndex = start;
		if (angleAddress.test(text)) {
			ending.lastIndex = angleAddress.lastIndex;
			if (ending.test(text)) return ending.lastIndex;
		}
		for (let i = start; i < text.length; i++) {
			const close = pairs.get(i);
			if (close !== undefined) i = close;
			else if (text[i] === "(") return undefined;
			else if (text[i] === ")") return i + 1;
			else if (text[i] === " " || text[i] === "\n") {
				ending.lastIndex = i;
				if (ending.test(text)) return ending.lastIndex;
				if (mode === "unwrap") return undefined;
			}
		}
		// An address that doesn't end is left out on its own line only.
		return mode === "label" ? text.length : undefined;
	}

	const outerAddress = /\]\( *(?:\n *)?/y;
	let result = "";
	let position = 0;
	while (true) {
		const found = opening.exec(text);
		if (found === null) return result + text.slice(position);
		let start = found.index;
		let end = linkEnd(opening.lastIndex);
		if (end === undefined) continue;
		// An image that is a link's whole text goes with that link.
		if (found[0].startsWith("!") && text[start - 1] === "[") {
			outerAddress.lastIndex = end;
			const outerEnd = outerAddress.test(text) ? linkEnd(outerAddress.lastIndex) : undefined;
			if (outerEnd !== undefined) {
				start--;
				end = outerEnd;
			}
		}
		const link = text.slice(start, end);
		if (mode === "unwrap" && /\n *(?:~~~|```)/.test(link)) continue;
		result += text.slice(position, start) + (mode === "unwrap" ? link.replaceAll("\n", " ") : found[1]!);
		position = opening.lastIndex = end;
	}
}

/** `markdown`, of one line, without its marks: a link keeps its text, code everything in it. */
function plainInline(markdown: string): string {
	// Control characters are gone by now: NUL marks what the later patterns must leave alone, and another one a break or a
	// block's tag, which alone counts as a space beside the marks for bold and the like.
	const blockSpace = "\x01";
	const kept: string[] = [];
	const keep = (text: string) => `\0${kept.push(text) - 1}\0`;
	const literal = markdown
		.replace(
			/\\([!-/:-@[-`{-~])|(?<!`)(`+)(?!`)(.+?)(?<!`)\2(?!`)/g,
			(_all, character: string | undefined, _ticks, code: string) => keep(character ?? code.trim()),
		)
		.replace(/<((?:https?:\/\/|mailto:)[^\s<>]+)>/g, (_all, address: string) => keep(address))
		.replace(TAG, (_all, block: string | undefined) => (block === undefined ? keep(" ") : blockSpace))
		.replace(/\[\^[^[\]]*\]/g, "");
	return inlineLinks(literal, "label")
		.replaceAll(blockSpace, " ")
		.replace(/!?\[([^[\]]*)\]\[[^[\]]*\]/g, "$1")
		.replace(/~~(?=\S)(.+?)(?<=\S)~~/g, "$1")
		.replace(/\*\*(?=\S)(.+?)(?<=\S)\*\*/g, "$1")
		.replace(/(?<![\p{L}\p{N}_])__(?=\S)(.+?)(?<=\S)__(?![\p{L}\p{N}_])/gu, "$1")
		.replace(/(?<![\w*])\*(?=[^\s*])(.+?)(?<=[^\s*])\*(?![\w*])/g, "$1")
		.replace(/(?<![\p{L}\p{N}_])_(?=[^\s_])(.+?)(?<=[^\s_])_(?![\p{L}\p{N}_])/gu, "$1")
		.replace(/\0(\d+)\0/g, (_all, index) => kept[Number(index)]!);
}

const RULE = /^([-*_])(?:\s*\1){2,}$/;

function plainLine(line: string): string {
	// A rule, a heading's underline, a link's address.
	if (RULE.test(line) || /^(?:=+|--)$/.test(line) || /^\[[^\]]+\]:\s/.test(line)) return "";
	if (line.startsWith("|")) {
		if (/^[\s|:-]+$/.test(line)) return "";
		// Protect escaped pipes through inline parsing, including in code spans. Controls are already gone.
		const pipe = "\x02";
		const cells = line
			.replace(/\\[\\|]/g, (pair) => (pair === "\\|" ? pipe : pair))
			.split("|")
			.map((cell) => cell.trim());
		return plainInline(cells.filter((cell) => cell !== "").join(", ")).replaceAll(pipe, "|");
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
	// Indented code can't start in the middle of a paragraph; in a list it is indented from the item's text.
	let codeCanStart = true;
	const listIndents: number[] = [];
	for (const raw of inlineLinks(stripControls(markdown), "unwrap").split("\n")) {
		// Without its indentation and a quote's marks.
		const line = raw.replace(/^[\s>]+/, "").trimEnd();
		if (line === "") {
			codeCanStart = true;
			continue;
		}
		let isHeading = false;
		if (fence === undefined && !inComment) {
			const indent = raw.length - raw.trimStart().length;
			const previousIndent = listIndents.at(-1) ?? 0;
			while (indent < (listIndents.at(-1) ?? 0)) listIndents.pop();
			const codeIndent = (listIndents.at(-1) ?? 0) + 4;
			if (codeCanStart && indent >= codeIndent) {
				if (code.length <= max) code += ` ${raw.trim()}`;
				continue;
			}
			// A line of `=` or `-` right under a paragraph makes that a heading.
			const underlines =
				!codeCanStart && indent >= previousIndent && indent < codeIndent && /^(?:=+|-+)$/.test(line);
			if (RULE.test(line) || underlines) {
				codeCanStart = true;
				continue;
			}
			const item = /^ *(?:[-+*]|\d{1,9}[.)]) {1,4}(?=\S)/.exec(raw)?.[0];
			if (item !== undefined) listIndents.push(item.length);
			isHeading = indent < codeIndent && /^#{1,6}(?: |$)/.test(item === undefined ? line : raw.slice(item.length));
		}
		codeCanStart = isHeading;
		const marker = inComment ? undefined : /^(?:`{3,}|~{3,})/.exec(line)?.[0];
		if (fence !== undefined) {
			if (marker?.startsWith(fence) && marker === line) {
				fence = undefined;
				codeCanStart = true;
			} else if (code.length <= max) code += ` ${line}`;
		} else if (marker !== undefined && (marker.startsWith("~") || !line.slice(marker.length).includes("`"))) {
			fence = marker;
		} else {
			const visible = removeComments(line, inComment);
			inComment = visible.inComment;
			const text = spaced(plainLine(cutAtCharacter(visible.text.trim(), LINE_MAX)));
			if (text !== "") prose += `${prose && " "}${text}`;
			if (prose.length > max) break;
		}
	}
	return truncate(prose || spaced(code), max);
}
