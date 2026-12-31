// A passage is read back from an answer as Pi Roam draws it, so the cases run on the real thing in a browser.
import assert from "node:assert/strict";
import { it } from "node:test";
import { Markdown } from "@earendil-works/elanor-markdown/react";
import { componentPage } from "@earendil-works/pi-roam/v1/testing/component";
import { waitFor } from "@testing-library/dom";
import { codeSpan, markdownOf } from "../markdown.ts";

const ANSWER = `## Plan

Some **bold**, *it*, ~~old~~ and \`a code\` with a [link](https://pi.dev/x).

3. three
4. four
   - nested
   - more

- [x] done
- [ ] to do

\`\`\`
if (a) {

	b("\`\`");
}
\`\`\`

| Name | Size |
| --- | --- |
| a | 1 |
| b | 2 |

> said
>
> twice`;

/** Draws the answer; answers how to find an element of it. */
async function drawn() {
	const page = await componentPage({ builtIns: ["things", "transcript", "mentions", "preferences"] });
	page.render(<Markdown text={ANSWER} />);
	await waitFor(() => assert.ok(document.querySelector("blockquote")));
	return (selector: string, index = 0) => document.querySelectorAll(selector)[index]!;
}

function range(from: Node, to: Node): Range {
	const range = document.createRange();
	range.setStart(from, 0);
	range.setEnd(to, to.childNodes.length);
	return range;
}

it("gives a whole answer as it was written", async () => {
	const at = await drawn();
	assert.equal(markdownOf(range(at("h2, h3").parentElement!, at("blockquote"))).replace(/^#+/, "##"), ANSWER);
});

it("gives a passage inside one block as its words, and marks only what it holds", async () => {
	const at = await drawn();
	assert.equal(markdownOf(range(at("ol li"), at("ol li"))), "three");
	assert.equal(markdownOf(range(at("strong"), at("strong"))), "bold");
	const p = at("p");
	const words = document.createRange();
	words.setStart(p.firstChild!, 2);
	words.setEnd(at("p em").firstChild!, 1);
	assert.equal(markdownOf(words), "me **bold**, *i*");
});

it("keeps a list's numbers, a table's header and a code block's lines when only a part is selected", async () => {
	const at = await drawn();
	assert.equal(markdownOf(range(at("ol > li", 1), at("ol > li ul"))), "four\n- nested\n- more");
	assert.equal(
		markdownOf(range(at("ul:has([role=checkbox]) li"), at("ul:has([role=checkbox]) li", 1))),
		"- [x] done\n- [ ] to do",
	);
	assert.equal(markdownOf(range(at("td", 2), at("td", 3))), "| Name | Size |\n| --- | --- |\n| b | 2 |");
	const code = range(at("pre code"), at("pre code"));
	code.setStart(at("pre code").firstChild!, 0);
	code.setEnd(at("pre code").firstChild!, "if (a)".length);
	assert.equal(markdownOf(code), "`if (a)`");
	code.setEnd(at("pre code").firstChild!, 'if (a) {\n\n\tb("``");'.length);
	assert.equal(markdownOf(code), '```\nif (a) {\n\n\tb("``");\n```');
});

it("keeps code as code, a formula as its TeX, and words as they read", () => {
	const text = (html: string) => {
		document.body.innerHTML = html;
		return markdownOf(range(document.querySelector("[data-at]")!, document.querySelector("[data-at]")!));
	};
	assert.equal(text("<p>a <code data-at>*b*</code></p>"), "`*b*`");
	assert.equal(text('<p data-at>is <span data-tex="$x^2$"><i aria-hidden="true">x2</i></span></p>'), "is $x^2$");
	assert.equal(text("<p>a <code data-at> x </code></p>"), "`  x  `");
	assert.equal(codeSpan("   "), "`   `");
	const long = ` ${"x".repeat(300_000)}`;
	const started = performance.now();
	assert.equal(codeSpan(long), `\`${long}\``);
	assert.ok(performance.now() - started < 1_000, "long code takes little time");
	assert.equal(text("<p data-at>a <strong>two </strong>b</p>"), "a **two** b");
	assert.equal(text('<p data-at>a <a href="https://a.b/c(d">x</a></p>'), "a [x](<https://a.b/c(d>)");
	assert.equal(text("<blockquote data-at><p>a</p><p>b</p></blockquote>"), "> a\n>\n> b");
	assert.equal(text("<p data-at>*a* &lt;b&gt; [c](d)</p>"), "*a* <b> [c](d)");
	assert.ok(text(`<pre data-at>${"`a\n".repeat(200_000)}b</pre>`).startsWith("```\n`a\n"));
});
