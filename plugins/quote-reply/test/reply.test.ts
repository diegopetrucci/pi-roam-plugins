// Reply as a person uses it. A full page: the button joins the transcript and the composer of the coding app, which it
// finds by Pi Roam's own attributes, and the message is checked as the transcript shows it once sent.
import assert from "node:assert/strict";
import { join } from "node:path";
import { after, before, it } from "node:test";
import { fileURLToPath } from "node:url";
import { BACKGROUND_CONTEXT as context, SIGN_IN_STORAGE, type WorkspaceId } from "@earendil-works/pi-roam/v1";
import { makeWorkspace, Things } from "@earendil-works/pi-roam/v1/server";
import { SignIns } from "@earendil-works/pi-roam/v1/server/sign-in";
import { SessionWorkspace } from "@earendil-works/pi-roam/v1/sessions";
import {
	callAnswer,
	DESKTOP,
	ids,
	type OpenedPage,
	openPage,
	owner,
	PHONE,
	person,
	SHOTS,
	TEST_MODEL_PROVIDER,
	testModelProvider,
} from "@earendil-works/pi-roam/v1/testing";

const PLUGIN = fileURLToPath(new URL("..", import.meta.url));
const ANSWER = `The sync moved to the Italy mini, and **both readers** were in use.

- Copy the manifest first, as it lists every export.
- Then copy the exports, oldest first, and check each one against the manifest.
- Only then turn the old sync off. Keep its folder for a week, in case an export turns out to be missing.
- Last, tell the readers about the new address.

Nothing is lost if you stop halfway.`;

const REPLY = "[data-quote-reply] button";
const TEXT = "[data-transcript-answer] [data-transcript-markdown]";
/** The message being written, without the line breaks at its end. */
const DRAFT = "document.querySelector('[data-message]').innerText.trimEnd()";

let page: OpenedPage;
before(async () => {
	page = await openPage(
		{
			plugins: [PLUGIN, TEST_MODEL_PROVIDER],
			as: owner,
			viewport: DESKTOP,
			allowWarnings: "Pi Roam's model picker warns when a page is left before it is drawn",
		},
		context,
	);
	await openSession();
});
after(() => page?.close(context));

const global = () => page.server.host.root(async (ctx) => (await ctx.get(Things, {})).pi({}, ctx), context);

/** Opens a new session whose agent has answered (with `script`, in turn); answers its address. */
async function openSession(script: readonly string[] = [ANSWER, "Done."]): Promise<string> {
	const by = { kind: "person", person: page.as.person } as const;
	const { host } = page.server;
	const pi = await global();
	const provider = await testModelProvider(page.server, { workspace: pi, by: page.as, script }, context);
	const input = { model: { provider, model: ids.model("faux-1"), thinking: "off" } } as const;
	const session: WorkspaceId = await host.root(async (ctx) => {
		const things = await ctx.get(Things, {});
		return (await makeWorkspace(things, SessionWorkspace, { workspace: pi, name: "Sync", by, input }, ctx)).workspace;
	}, context);
	const address = `/w/${pi}/${session}?app=pi.coding.app`;
	await page.open(address);
	await page.browser.type("[data-message]", "Where are we?");
	await page.browser.click("[data-composer-send]");
	await page.browser.wait("document.querySelector('[data-transcript-answer-foot]')");
	return address;
}

/** Where the text of the element `selector` finds starts and ends on the screen. */
const ends = (selector: string) =>
	page.browser.evaluate<{ from: readonly [number, number]; to: readonly [number, number] }>(`(() => {
		const range = document.createRange();
		range.selectNodeContents(document.querySelector(${JSON.stringify(selector)}));
		const lines = [...range.getClientRects()].filter((line) => line.width > 0);
		const [a, z] = [lines[0], lines.at(-1)];
		return { from: [a.left + 1, a.top + a.height / 2], to: [z.right - 1, z.top + z.height / 2] };
	})()`);

const mouse = (type: string, [x, y]: readonly [number, number], clickCount = 1) =>
	page.browser.call("Input.dispatchMouseEvent", { type, x, y, button: "left", buttons: 1, clickCount });

/** Drags over the text from the start of `first` to the end of `last`. */
async function select(first: string, last = first): Promise<void> {
	const { from } = await ends(first);
	const { to } = await ends(last);
	await mouse("mouseMoved", from);
	await mouse("mousePressed", from);
	await mouse("mouseMoved", [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2]);
	await mouse("mouseMoved", to);
	assert.equal(await page.browser.evaluate(`document.querySelector(${JSON.stringify(REPLY)}) === null`), true);
	await mouse("mouseReleased", to);
	await frames();
}

/** By then what an event led to is drawn. */
const frames = () =>
	page.browser.evaluate("new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)))");

async function tap([x, y]: readonly [number, number]): Promise<void> {
	await page.browser.call("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y }] });
	await page.browser.call("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
}

const gone = () => page.browser.wait(`document.querySelector(${JSON.stringify(REPLY)}) === null`);
const shot = (name: string) => page.browser.screenshot(join(SHOTS, `quote-reply-${name}.png`));

it("quotes a short passage as text, a long one as a chip, and sends both as quotes", async () => {
	const { browser } = page;
	await select(`${TEXT} strong`);
	await browser.settled(REPLY);
	await shot("select");
	await browser.click(REPLY);
	await gone();
	assert.equal(await browser.evaluate(DRAFT), "> both readers");
	assert.equal(await browser.evaluate("document.activeElement.matches('[data-message]')"), true);
	await browser.call("Input.insertText", { text: "Which two?" });

	await select(`${TEXT} li`, `${TEXT} li:last-child`);
	await browser.click(REPLY);
	await browser.wait("document.querySelector('[data-message] [data-chip-kind=quote]')");
	await browser.call("Input.insertText", { text: "Do this today." });
	await shot("message");

	await browser.click("[data-composer-send]");
	await browser.wait("document.querySelectorAll('[data-transcript-user] [data-transcript-quoted]').length === 2");
	await shot("sent");
	assert.deepEqual(browser.errors, []);
	assert.deepEqual(page.server.errors, []);
});

it("shows Reply only for a passage of one answer", async () => {
	const { browser } = page;
	await openSession();
	await select("[data-transcript-user] p", `${TEXT} strong`);
	await gone();
	await select("[data-transcript-user] p");
	await gone();
	// A triple click on the last paragraph ends its selection past the answer.
	const { from } = await ends(`${TEXT} p:last-child`);
	for (const count of [1, 2, 3]) {
		await mouse("mousePressed", from, count);
		await mouse("mouseReleased", from, count);
	}
	// The button moves from the double click's word to the whole paragraph.
	await frames();
	await browser.click(REPLY);
	await gone();
	assert.equal(await browser.evaluate(DRAFT), "> Nothing is lost if you stop halfway.");
	await select(`${TEXT} strong`);
	await browser.settled(REPLY);
	await browser.escape();
	await gone();
	await browser.evaluate("window.dispatchEvent(new Event('resize'))");
	await frames();
	await gone();
});

it("shows nothing for a selection across two answers", async () => {
	const { browser } = page;
	await openSession(["First **answer**.", "Second **answer**."]);
	await browser.type("[data-message]", "And?");
	await browser.click("[data-composer-send]");
	await browser.wait(`document.querySelectorAll("${TEXT}").length === 2`);
	const second = `[data-row-key]:has(${TEXT}):not(:has(~ [data-row-key] ${TEXT})) ${TEXT} strong`;
	await browser.settled(second);
	await select(`${TEXT} strong`, second);
	assert.match(await browser.evaluate("getSelection().toString()"), /answer[\s\S]*And\?[\s\S]*answer/);
	await gone();
});

it("adds the quote at the end of the message, whatever is selected in it", async () => {
	const { browser } = page;
	await openSession();
	await browser.type("[data-message]", "Keep these words");
	await browser.evaluate("getSelection().selectAllChildren(document.querySelector('[data-message]'))");
	await frames();
	await select(`${TEXT} li`, `${TEXT} li:last-child`);
	await browser.click(REPLY);
	await browser.wait("document.querySelector('[data-message] [data-chip-kind=quote]')");
	await browser.evaluate("getSelection().selectAllChildren(document.querySelector('[data-message]'))");
	await frames();
	await select(`${TEXT} strong`);
	await browser.click(REPLY);
	await gone();
	const draft = await browser.evaluate<string>(DRAFT);
	assert.match(draft, /^Keep these words\n[\s\S]*Copy the manifest first[\s\S]*\n> both readers$/);
	// Nothing of the quotes is left in the hidden composer's own draft.
	assert.equal(await browser.evaluate("Object.keys(localStorage).some((key) => key.includes('quote-reply'))"), false);
});

it("quotes nothing once something else is selected by the press", async () => {
	const { browser } = page;
	await openSession();
	await select(`${TEXT} strong`);
	await browser.settled(REPLY);
	const button = await browser.box(REPLY);
	const at = [button.x + button.width / 2, button.y + button.height / 2] as const;
	// The page isn't told, as on an iPhone.
	await browser.evaluate(`(() => {
		window.addEventListener("selectionchange", (event) => event.stopImmediatePropagation(), { capture: true });
		getSelection().selectAllChildren(document.querySelector("[data-transcript-user] p"));
	})()`);
	await mouse("mousePressed", at);
	await mouse("mouseReleased", at);
	await gone();
	assert.equal(await browser.evaluate(DRAFT), "");
});

it("writes into the message of the pane the passage is in", async () => {
	const { browser } = page;
	const spawn = 'return await tools.pi__subagents__tools__spawn({ name: "helper", task: "Look into it" })';
	// The subagent's answers come from the same script, but it has no spawn: its call fails, and it answers.
	await openSession([callAnswer("codemode", { code: spawn }), ANSWER, "Done."]);
	// Pressed by the page, not the mouse: the rows still move while the subagent's report comes in.
	const open = `document.querySelector("[aria-label=\\"Open helper's transcript\\"]")`;
	await browser.wait(open);
	await browser.evaluate(`${open}.click()`);
	const pane = "[data-subagents-pane]";
	await browser.settled(`${pane} ${TEXT} li`);
	await select(`${pane} ${TEXT} strong`);
	await browser.settled(REPLY);
	await shot("pane");
	await browser.click(REPLY);
	const drafts = await browser.evaluate<string[][]>(`[true, false].map((inPane) =>
		[...document.querySelectorAll("[data-message]")]
			.filter((message) => (message.closest("${pane}") !== null) === inPane)
			.map((message) => message.innerText.trim()))`);
	assert.deepEqual(drafts, [["> both readers"], [""]]);
	assert.deepEqual(browser.errors, []);
});

it("shows Reply at the foot of the transcript for a finger", async () => {
	const { browser } = page;
	await browser.size(PHONE);
	await openSession();
	const { from } = await ends(`${TEXT} strong`);
	await tap(from);
	// Chrome's emulated finger selects nothing: the selection a long press makes is made by hand.
	await browser.evaluate(
		`getSelection().selectAllChildren(document.querySelector(${JSON.stringify(`${TEXT} strong`)}))`,
	);
	await browser.settled(REPLY);
	await shot("phone");
	const button = await browser.box(REPLY);
	const field = await browser.box("[data-composer-field]");
	assert.ok(button.y + button.height <= field.y && button.y > from[1], "between the passage and the composer");
	await tap([button.x + button.width / 2, button.y + button.height / 2]);
	await browser.wait(`${DRAFT}.startsWith("> ")`);
	assert.equal(await browser.evaluate("document.activeElement.matches('[data-message]')"), true);
	await shot("phone-message");
});

it("shows Reply in sight for a passage of a code block taller than the screen", async () => {
	const { browser } = page;
	await browser.size(PHONE);
	await openSession([`Run this:\n\n\`\`\`\n${"line of code\n".repeat(80)}\`\`\``]);
	const code = `${TEXT} pre code`;
	const lines = 80;
	// Up to where the block goes on below the screen, by the wheel: the transcript would go back to its end otherwise.
	await browser.call("Input.dispatchMouseEvent", { type: "mouseWheel", x: 200, y: 400, deltaX: 0, deltaY: -700 });
	await browser.wait(`document.querySelector("${code}").getBoundingClientRect().bottom > innerHeight + 100`);
	const block = await browser.box(code);
	await tap([block.x + 5, 400]);
	await browser.evaluate(`(() => {
		const text = document.querySelector("${code}").firstChild;
		const from = Math.floor((400 - ${block.y}) / ${block.height / lines}) * "line of code\\n".length;
		getSelection().setBaseAndExtent(text, from, text, from + 4);
	})()`);
	await browser.settled(REPLY);
	const button = await browser.box(REPLY);
	const field = await browser.box("[data-composer-field]");
	assert.ok(button.y > 400 && button.y + button.height <= field.y, "between the passage and the composer");
});

// As an iPhone does it (Safari 27.2): after the start of the touch that selects, the page is told nothing more.
it("finds a finger's selection by itself, without any event after the touch's start", async () => {
	const { browser } = page;
	await browser.size(PHONE);
	await openSession();
	const choose = (end: number) =>
		browser.evaluate(`(() => {
			const text = document.querySelector("${TEXT} li").firstChild;
			getSelection().setBaseAndExtent(text, 0, text, ${end});
		})()`);
	// Before the plugin's own listeners, which are on the document.
	await browser.evaluate(`(() => {
		window.told = new AbortController();
		for (const name of ["selectionchange", "touchmove", "touchend", "touchcancel", "pointermove", "pointerup", "pointercancel", "scroll"])
			window.addEventListener(name, (event) => event.stopImmediatePropagation(), { capture: true, signal: told.signal });
	})()`);
	const { from } = await ends(`${TEXT} li`);
	await browser.call("Input.dispatchTouchEvent", {
		type: "touchStart",
		touchPoints: [{ x: from[0], y: from[1] }],
	});
	await browser.evaluate("window.dispatchEvent(new Event('blur'))");
	await frames();
	await choose("Copy".length);
	await browser.settled(REPLY);
	await choose("Copy the manifest".length);
	await browser.call("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
	await browser.evaluate("told.abort()");
	const button = await browser.box(REPLY);
	await tap([button.x + button.width / 2, button.y + button.height / 2]);
	await gone();
	assert.equal(await browser.evaluate(DRAFT), "> Copy the manifest");
	assert.deepEqual(browser.errors, []);
});

it("stops looking a while after the last touch, also when a press on Reply never ends", async () => {
	const { browser } = page;
	await openSession();
	// The plugin's own timers, a clock to put forward, and a phone that keeps the end of every touch to itself.
	await browser.evaluate(`(() => {
		window.looking = new Set();
		const { setInterval, clearInterval } = window;
		window.setInterval = (run, wait, ...rest) => {
			const timer = setInterval(run, wait, ...rest);
			if (wait === 250) looking.add(timer);
			return timer;
		};
		window.clearInterval = (timer) => (looking.delete(timer), clearInterval(timer));
		const now = performance.now.bind(performance);
		window.later = 0;
		performance.now = () => now() + later;
		for (const name of ["touchend", "pointerup", "pointercancel", "click"])
			window.addEventListener(name, (event) => event.stopImmediatePropagation(), { capture: true });
	})()`);
	const choose = (end: number) =>
		browser.evaluate(`(() => {
			const text = document.querySelector("${TEXT} li").firstChild;
			getSelection().setBaseAndExtent(text, 0, text, ${end});
		})()`);
	const wait = () => browser.evaluate("window.later += 11_000");
	const { from } = await ends(`${TEXT} li`);
	await tap(from);
	await choose("Copy".length);
	await browser.settled(REPLY);
	assert.equal(await browser.evaluate("looking.size"), 1);
	await wait();
	await browser.wait("looking.size === 0");
	await browser.settled(REPLY);

	const button = await browser.box(REPLY);
	await tap([button.x + button.width / 2, button.y + button.height / 2]);
	await browser.wait("looking.size === 1");
	await wait();
	await browser.wait("looking.size === 0");
	// Reply follows the selection again.
	await browser.evaluate("getSelection().removeAllRanges()");
	await gone();
	assert.deepEqual(browser.errors, []);
});

it("shows nothing once Pi Roam marks its answers otherwise, nor to a reader who can't write", async () => {
	const { browser, server } = page;
	await browser.size(DESKTOP);
	const address = await openSession();
	await browser.evaluate(`document.querySelector("${TEXT}").removeAttribute("data-transcript-markdown")`);
	await select("[data-transcript-answer] strong");
	await gone();

	const reader = await person(server, { name: "Vera", in: [await global()], role: "viewer" }, context);
	const signIn = { provider: "test", subject: reader.person, label: "test", kind: "browser" } as const;
	const { token } = await server.host.root(
		async (ctx) => (await ctx.get(SignIns, {})).issue({ person: reader.person, name: "Vera", ...signIn }, ctx),
		context,
	);
	await browser.evaluate(`localStorage.setItem(${JSON.stringify(SIGN_IN_STORAGE)}, ${JSON.stringify(token)})`);
	await page.open(address);
	await browser.settled(`${TEXT} li`);
	assert.equal(await browser.evaluate("document.querySelector('[data-message]') === null"), true);
	await select(`${TEXT} strong`);
	assert.equal(await browser.evaluate("getSelection().toString()"), "both readers");
	await gone();
	assert.deepEqual(browser.errors, []);
});
