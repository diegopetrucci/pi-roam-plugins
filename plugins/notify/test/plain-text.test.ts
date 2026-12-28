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
	]) {
		const started = performance.now();
		plainExcerpt(part.repeat(200_000), MAX);
		const took = performance.now() - started;
		assert.ok(took < 3_000, `${JSON.stringify(part)}: ${Math.round(took)} ms`);
	}
});
