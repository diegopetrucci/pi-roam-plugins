// A passage of a drawn answer as Markdown again: lists, tables, code and formulas would lose their form as plain text.
import { elementAt } from "./passage.ts";

/** What is drawn but isn't part of the text. A task's checkbox is read with its item. */
const NOT_TEXT = "[aria-hidden=true], [role=checkbox], input, svg";

/** What a node is written as, and the line breaks between it and what is around it. */
type Piece = { readonly text: string; readonly gap: "" | "\n" | "\n\n" };

/**
 * `range`'s Markdown. A selection inside one paragraph, heading or list item is its words alone, in code still code;
 * more than one item or cell is a list or a table. Words are as they read on the page, never escaped.
 */
export function markdownOf(range: Range): string {
	const at = elementAt(range.commonAncestorContainer);
	const whole =
		at.closest("[data-tex], pre") ??
		at.closest("code") ??
		(at.matches("ul, ol, blockquote") ? at : at.matches("table, thead, tbody, tr") ? at.closest("table") : null);
	return (whole === null ? contents(at, range) : write(whole, range).text).trim();
}

function contents(parent: Node, range: Range): string {
	let text = "";
	let gap = "";
	for (const child of parent.childNodes) {
		if (!range.intersectsNode(child)) continue;
		const piece = write(child, range);
		if (piece.text === "") continue;
		const between = piece.gap.length > gap.length ? piece.gap : gap;
		text = text === "" || between === "" ? text + piece.text : `${text.trimEnd()}${between}${piece.text}`;
		gap = piece.gap;
	}
	return text;
}

function write(node: Node, range: Range): Piece {
	if (!(node instanceof Element)) return inline(selectedText(node, range));
	if (node.matches(NOT_TEXT)) return inline("");
	const formula = node.getAttribute("data-tex");
	if (formula !== null) return formula.startsWith("$$") ? block(formula) : inline(formula);
	const tag = node.localName;
	if (tag === "pre") return code(selectedText(node, range));
	if (tag === "table") return block(table(node, range));
	if (tag === "ul" || tag === "ol") {
		return { text: list(node, range), gap: node.parentElement?.localName === "li" ? "\n" : "\n\n" };
	}
	if (tag === "br") return inline("\n");
	if (tag === "hr") return block("---");
	const text = contents(node, range);
	if (text.trim() === "") return inline(text);
	switch (tag) {
		case "strong":
			return inline(marked("**", text));
		case "em":
			return inline(marked("*", text));
		case "del":
			return inline(marked("~~", text));
		case "code":
			return inline(codeSpan(text));
		case "a": {
			const href = node.getAttribute("href");
			if (href === null || href === text) return inline(text);
			return inline(`[${text}](${/[()\s]/.test(href) ? `<${href}>` : href})`);
		}
		case "blockquote":
			return block(quoted(text));
		case "p":
		case "div":
		case "details":
		case "summary":
			return block(text);
	}
	// An answer's headings are drawn one level down, below the page's title.
	const level = /^h([2-6])$/.exec(tag)?.[1];
	return level === undefined ? inline(text) : block(`${"#".repeat(Number(level) - 1)} ${text}`);
}

/** `text` between two of `mark`, the spaces at its ends outside: marks beside a space mark nothing. */
const marked = (mark: string, text: string): string => text.replace(/\S(?:[\s\S]*\S)?/, (words) => mark + words + mark);

const inline = (text: string): Piece => ({ text, gap: "" });
const block = (text: string): Piece => ({ text, gap: "\n\n" });

function list(node: Element, range: Range): string {
	const first = Number(node.getAttribute("start") ?? 1);
	return [...node.children]
		.map((item, index) => {
			if (!range.intersectsNode(item)) return "";
			const text = contents(item, range).trim();
			if (text === "") return "";
			const task = item.querySelector(":scope > [role=checkbox]")?.getAttribute("aria-checked");
			const marker = node.localName === "ol" ? `${first + index}. ` : "- ";
			const box = task == null ? "" : task === "true" ? "[x] " : "[ ] ";
			return marker + box + text.replace(/\n(?=.)/g, `\n${" ".repeat(marker.length)}`);
		})
		.filter((item) => item !== "")
		.join("\n");
}

/** The rows with something selected, whole and below the table's header: cells mean little without their row and column. */
function table(node: Element, range: Range): string {
	const rows = [...node.querySelectorAll("tr")].filter(
		(row, index) => index === 0 || (range.intersectsNode(row) && selectedText(row, range).trim() !== ""),
	);
	const lines = rows.map((row) => {
		const all = row.ownerDocument.createRange();
		all.selectNodeContents(row);
		return `| ${[...row.children].map((cell) => contents(cell, all).trim().replace(/\n+/g, " ").replaceAll("|", "\\|")).join(" | ")} |`;
	});
	const columns = rows[0]?.children.length ?? 0;
	return [lines[0], `|${" --- |".repeat(columns)}`, ...lines.slice(1)].join("\n");
}

function code(text: string): Piece {
	const lines = text.replace(/^\n+/, "").trimEnd();
	if (!lines.includes("\n")) return block(codeSpan(lines.trim()));
	const fence = "`".repeat(Math.max(3, longestTicks(lines) + 1));
	return block(`${fence}\n${lines}\n${fence}`);
}

/** `text` as inline code. */
export function codeSpan(text: string): string {
	const ticks = "`".repeat(longestTicks(text) + 1);
	const ticksAtEnds = text.startsWith("`") || text.endsWith("`");
	// Markdown takes one space off both ends, but for spaces alone.
	const spacesAtEnds = text.startsWith(" ") && text.endsWith(" ") && text.trim() !== "";
	const space = ticksAtEnds || spacesAtEnds ? " " : "";
	return ticks + space + text + space + ticks;
}

const longestTicks = (text: string): number =>
	(text.match(/`+/g) ?? []).reduce((longest, run) => Math.max(longest, run.length), 0);

/** `markdown` as a Markdown quote. */
export function quoted(markdown: string): string {
	return markdown.replace(/^/gm, "> ").replace(/^> $/gm, ">");
}

/** The part of `node`'s text inside `range`. */
function selectedText(node: Node, range: Range): string {
	const part = node.ownerDocument!.createRange();
	part.selectNodeContents(node);
	if (range.compareBoundaryPoints(Range.START_TO_START, part) > 0) {
		part.setStart(range.startContainer, range.startOffset);
	}
	if (range.compareBoundaryPoints(Range.END_TO_END, part) < 0) part.setEnd(range.endContainer, range.endOffset);
	return part.toString();
}
