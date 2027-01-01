// What a notification shows of an answer: its words, whatever Markdown or hostile text it has.
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { oneLine, plainExcerpt } from "../plain-text.ts";

const MAX = 240;

const shows = (what: string, markdown: string, text: string) =>
	it(what, () => assert.equal(plainExcerpt(markdown, MAX), text));

describe("an answer shows", () => {
	shows("its words as they are", "The A-numbers are gone.\nAll of them.", "The A-numbers are gone. All of them.");
	shows(
		"no marks and no links' addresses",
		'## Done\n\n**All 12 tests** pass on *every* system, see [the `ci` run](https://ci.example/runs/1?a=(b) "Run")[^1] and ![a chart](x.png).\n',
		"Done: All 12 tests pass on every system, see the ci run and a chart.",
	);
	shows(
		"no code blocks, rules, comments or HTML",
		[
			"```ts",
			"const a = 1;",
			"```",
			"Two files changed:",
			"",
			"| File | Lines |",
			"|:-----|------:|",
			"| a.ts | 3 |",
			"",
			"---",
			"<!-- not",
			"this -->",
			"<details><summary>More</summary>",
			"",
			"> It's quoted.",
			"</details>",
			"~~~~",
			"```",
			"~~~~",
			"[1]: https://example.com",
			"The end.",
		].join("\n"),
		"Two files changed: File, Lines a.ts, 3 More It's quoted. The end.",
	);
	shows(
		"its lists and headings on one line",
		"**Summary**\n\nFixed.\n\n- one\n  - [x] two\n* three\n\n## Next steps\n1. Merge\n2. Release\n\n## Questions?\nNone.",
		"Summary: Fixed. • one • two • three Next steps: 1. Merge 2. Release Questions? None.",
	);
	shows(
		"names, sums and code as they were written",
		"Set `__init__` and `a*b*c`, snake_case_name, 2 * 3 * 4, 5*6*7, C:\\new, a \\*star\\*, x < y && y > z, Vec<String>.",
		"Set __init__ and a*b*c, snake_case_name, 2 * 3 * 4, 5*6*7, C:\\new, a *star*, x < y && y > z, Vec<String>.",
	);
	shows("an address on its own", "Opened <https://example.com/pull/21>.", "Opened https://example.com/pull/21.");
	shows("code when there is nothing else", "```sh\nnpm  run ci\n```", "npm run ci");
	shows("no code that isn't closed", "Run:\n```\nrm -rf x", "Run:");
	shows("no comment, whatever is in it", "<!-- `-->`\nVisible <!-- \\-->\nand <!--> shown", "` Visible and shown");
	shows("a comment's marks in code", "a `` ` <!-- `` b <!-- ` --> c `d`, \\<!-- e", "a ` <!-- b c d, <!-- e");
	shows("what follows a long comment", `<!--${"x".repeat(5_000)}--> <!--\nhidden\n--> visible`, "visible");
	shows("nothing for nothing", " \n\n---\n", "");
	shows("no controls", "a\x1b[31mb\x1b]52;c;ZXZpbA==\x07c\x9b1md\0e \u202Egnp\u2066 \ud83d.", "abcd e gnp .");
});

describe("a Markdown table", () => {
	shows(
		"keeps escaped pipes in headings, cells and inline code",
		[String.raw`| A\|B | Kind |`, "| --- | --- |", "| `x\\|y` | code |", String.raw`| a\|\|b | \| |`].join("\n"),
		"A|B, Kind x|y, code a||b, |",
	);
	shows(
		"distinguishes escaped pipes from separators after escaped backslashes",
		String.raw`| path\\| x\\\|y |`,
		String.raw`path\, x\|y`,
	);
	shows("does not change backslashes in code outside a table", "Use `x\\|y`.", String.raw`Use x\|y.`);
});

describe("an answer's indented code is left out, and indented text kept", () => {
	const cases: [what: string, markdown: string, text: string][] = [
		["nested bullets", "- Build\n\n    - Compile\n    - Package\n\n- Ship", "• Build • Compile • Package • Ship"],
		["an item's further text", "1. Build\n\n    Compiled.\n\n2. Ship", "1. Build Compiled. 2. Ship"],
		["code in a list", "- Build\n\n      compile()\n\n- Ship", "• Build • Ship"],
		[
			"a return to the outer item",
			"- Build\n\n    - Compile\n\n      details\n\n    Packaged.",
			"• Build • Compile details Packaged.",
		],
		["code after a list", "- Build\n\nDone.\n\n    code()", "• Build Done."],
		["code after a rule of stars", "Done.\n\n* * *\n\n    sample()\n\nNext.", "Done. Next."],
		["code after a rule of dashes", "Done.\n\n- - -\n    sample()\n\nNext.", "Done. Next."],
		["code after a paragraph", "Ready.\n\n    one()\n    two()\n\nNext.", "Ready. Next."],
		["code after a heading", "## Build\n    compile()\n\nDone.", "Build: Done."],
		["code after an underlined heading", "Build\n===\n    compile()\n\nDone.", "Build Done."],
		["code after a heading underlined with one dash", "Build\n-\n    compile()\n\nDone.", "Build Done."],
		["code after a heading underlined with two", "Build\n--\n    compile()\n\nDone.", "Build Done."],
		["a list item with its text on the next line", "- Build\n-\n    Ship", "• Build - Ship"],
		["a dash on its own", "Done.\n\n-\n\nNext.", "Done. - Next."],
		["an underline far in", "One\n    ===\n    two", "One two"],
		["code after a heading in a list", "- ## Build\n      compile()\n\nDone.", "• ## Build Done."],
		["a hash far in", "One\n    # Bar\n    two", "One Bar: two"],
		["a paragraph that starts with a hash", "#123\n    is ready.", "#123 is ready."],
		["nothing but code", "    **literal**\n    two()", "**literal** two()"],
		["code after a fenced block", "~~~js\none()\n~~~\n    two()\n\nNext.", "Next."],
		["a fence of tildes with backticks beside it", "Ready.\n~~~lang`x`\none()\n~~~\nNext.", "Ready. Next."],
		["a paragraph's next line", "One\n    two", "One two"],
	];
	for (const [what, markdown, text] of cases) shows(what, markdown, text);
});

describe("HTML beside marks", () => {
	shows("a break after stars that mark nothing", "Math: 2**<br>3**4.", "Math: 2** 3**4.");
	shows("a break before tildes that mark nothing", "Keep ~~x<br/>~~ here.", "Keep ~~x ~~ here.");
	shows("a block's tag beside stars that mark nothing", "Keep **<hr>text** here.", "Keep ** text** here.");
	shows("bold around a tag", "Result: **<em>bold</em>** done.", "Result: bold done.");
	shows("bold around code in HTML", "**<code>npm test</code>** passed.", "npm test passed.");
	shows("struck text around a tag", "Keep ~~<b>old</b>~~ here.", "Keep old here.");
});

describe("a link shows its text only", () => {
	const links: [what: string, link: string][] = [
		["an address on a line of its own", "[notes](\n  https://example.test/a_(b)\n)"],
		["an image", "![notes](\nimage.png\n)"],
		["brackets in brackets", "[notes](https://example.test/a_(b_(c_(d))))"],
		["brackets in brackets, on a line of their own", "[notes](\n  https://example.test/a_(b_(c))\n)"],
		["an escaped opening bracket", "[notes](\n  https://example.test/a\\(b\n)"],
		["an escaped closing bracket and a title", "[notes](\n  /a\\)b\n  (Read me)\n)"],
		["an image with a title", '![notes](/a_(b_(c\\)d)) "Read ) here")'],
		["a title on the next line", "[notes](/a_(b_(c))\n  'Read ( here')"],
		["an address in angle brackets with an opening bracket", "[notes](<docs/a(b> (Title))"],
		["an address in angle brackets with a closing one", "[notes](<docs/a)b>)"],
		["an address in angle brackets with spaces, on its own line", '[notes](\n  <docs/one two)>\n  "title"\n)'],
		["an escaped angle bracket in an address", "[notes](<docs/a\\>b(c> 'Title')"],
		["an address like an HTML tag, with a title", '[notes](<a b(c> "title ) here")'],
		["an address like an HTML tag, on its own line", "[notes](\n <span foo>\n 'title ) here'\n)"],
		["a linked image", "[![notes](badge.svg)](https://ci.test/run)"],
		["a linked image over several lines", "[![notes](\n  badge.svg\n)](\n  /run_(a_(b))\n  'Title'\n)"],
		["a linked image with titles", '[![notes](badge.svg "status")](/run "Result")'],
		["a bracket in a title", "[notes](/a 'part ) two')"],
	];
	for (const [what, link] of links) shows(what, `See ${link} today.`, "See notes today.");
	for (const title of [
		"'Read me'",
		"(Read me)",
		"'Ava\\'s guide'",
		'"Read \\"this\\""',
		"(open \\( here)",
		"'Read ( here'",
		'"Read ) here"',
	])
		shows(
			`the title ${title}`,
			`See [notes](\n  https://example.test/a_(b)\n  ${title}\n) today.`,
			"See notes today.",
		);
	shows("a fence after one without an end", "Intro [x](\n~~~\n)\ncode\n~~~\nNext.", "Intro x Next.");
	shows("one without an end before a paragraph", 'See [one](x\n\n  "two")', 'See one "two")');
	shows("one beside a new paragraph", "See [one](x).\n\n(two)", "See one. (two)");
	shows("a link and its title in code", "Use `[notes](/a 'part ) two')`.", "Use [notes](/a 'part ) two').");
	shows(
		"one after an unfinished one in code",
		"Use `[x]((` and [notes](\n/a_(b_(c))\n) today.",
		"Use [x](( and notes today.",
	);
});

it("is cut after a word, never inside a character", () => {
	const words = oneLine("word, ".repeat(100), MAX);
	assert.match(words, /word…$/);
	assert.ok(words.length > 200 && words.length <= MAX, `${words.length}`);
	assert.equal(oneLine("x".repeat(240), MAX), "x".repeat(240));
	assert.equal(oneLine("x".repeat(241), MAX), `${"x".repeat(239)}…`);
	for (let before = 0; before < 12; before++) {
		const families = oneLine("x".repeat(before) + "👩‍👩‍👧‍👦".repeat(50), MAX);
		assert.match(families, /^x*(?:👩‍👩‍👧‍👦)+…$/u);
		assert.ok(families.length <= MAX);
	}
	assert.equal(plainExcerpt(`Hi a${"\u0301".repeat(2_000)}`, MAX), "Hi…");
});

it("takes little time for a text made to take long", () => {
	for (const part of [
		..."`*_[|\\\n>-&",
		..."**a |*a |_a |``a`|[a](( |<a |<!--|- || |~~|\x1b]|\x9b|x\n|<!-- ` -->|<!-- --> `` |<!--\n".split(
			/(?<=[^|])\|/,
		),
		"[a](\npath_(x)\n",
		"[a](path                 ",
		"[a](<",
		"[a](<b>",
		"[![a](b)](",
		"[![a](<b c>",
		"a\n-\n",
		"**<br>",
	]) {
		const started = performance.now();
		plainExcerpt(part.repeat(200_000), MAX);
		const took = performance.now() - started;
		assert.ok(took < 3_000, `${JSON.stringify(part)}: ${Math.round(took)} ms`);
	}
});
