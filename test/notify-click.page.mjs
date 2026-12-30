// After a click on a notification, the page in the Pi Roam app goes to its session. The app is stood in for: the page
// finds the channel an app gives it, and the file is the one the notification's own app leaves.
import assert from "node:assert/strict";
import { mkdir, rename, writeFile } from "node:fs/promises";
import path from "node:path";
import test from "node:test";
import { setTimeout as pause } from "node:timers/promises";
import { fileURLToPath } from "node:url";
import { BACKGROUND_CONTEXT as context } from "@earendil-works/pi-roam/v1";
import { makeWorkspace, ServerRuntime, Things } from "@earendil-works/pi-roam/v1/server";
import { SessionWorkspace } from "@earendil-works/pi-roam/v1/sessions";
import { DESKTOP, openPage, owner } from "@earendil-works/pi-roam/v1/testing";

const notify = fileURLToPath(new URL("../plugins/notify/", import.meta.url));

/** A page on a Pi with two sessions, in the app or in a browser; `click` clicks a notification of a session. */
async function opened(t, { inApp }) {
  const page = await openPage({ plugins: [notify], as: owner, viewport: DESKTOP }, context);
  t.after(() => page.close(context));
  const asServer = (run) => page.server.host.root(run, context);
  const [garden, kitchen] = await asServer(async (ctx) => {
    const things = await ctx.get(Things, {});
    const workspace = await things.pi({}, ctx);
    const by = { kind: "person", person: page.as.person };
    const make = async (name) => {
      const place = { workspace, name, input: { model: null, shared: true }, by };
      return (await makeWorkspace(things, SessionWorkspace, place, ctx)).workspace;
    };
    return [await make("Garden"), await make("Kitchen")];
  });
  if (inApp) {
    const source = "window.chrome ??= {}; window.chrome.webview = { postMessage() {} };";
    await page.browser.call("Page.addScriptToEvaluateOnNewDocument", { source });
  }
  const { cacheDir } = (await page.server.host.registry(ServerRuntime, context)).value;
  const folder = path.join(cacheDir, "notify");
  const click = async (text) => {
    await mkdir(folder, { recursive: true });
    // Whole at once, as the app leaves it.
    await writeFile(path.join(folder, "new"), text);
    await rename(path.join(folder, "new"), path.join(folder, "clicked"));
  };
  const at = () => page.browser.evaluate("location.pathname");
  await page.open(`/at/w/${garden}`);
  await page.browser.wait(`location.pathname.startsWith("/w/")`);
  const field = '[contenteditable="true"], textarea';
  await page.browser.wait(`document.querySelector(${JSON.stringify(field)}) !== null`);
  return { page, garden, kitchen, click, at, field };
}

test("the page goes to the session of a clicked notification, and keeps what is typed", async (t) => {
  const { page, garden, kitchen, click, at, field } = await opened(t, { inApp: true });
  page.browser.evaluate(`document.querySelector(${JSON.stringify(field)}).textContent`);
  await page.browser.type(field, "Not sent yet");
  await page.browser.evaluate("window.samePage = true");
  await click(kitchen);
  await page.browser.wait(`location.pathname.endsWith("/${kitchen}")`);
  await click(garden);
  await page.browser.wait(`location.pathname.endsWith("/${garden}")`);
  await page.browser.wait(
    `document.querySelector(${JSON.stringify(field)})?.textContent === "Not sent yet"`,
  );
  assert.equal(
    await page.browser.evaluate("window.samePage"),
    true,
    "without loading the page again",
  );
  await page.browser.back();
  await page.browser.wait(`location.pathname.endsWith("/${kitchen}")`);

  const before = await at();
  for (const text of [
    "../../settings",
    "https://example.com",
    garden.replace(/.$/, (end) => (end === "0" ? "1" : "0")),
  ]) {
    await click(text);
    await pause(1_200);
    assert.equal(await at(), before, `stays for ${text}: no session of this Pi`);
  }
  assert.deepEqual(page.server.errors, []);
  assert.deepEqual(page.browser.errors, []);
});

const fields = {
  "a text field": `const field = document.createElement("textarea");`,
  "an editor of its own": `const field = document.createElement("div");
    field.attachShadow({ mode: "open" }).append(document.createElement("textarea"));`,
  "a custom element": `const field = document.createElement("some-editor");`,
  "an open dialog": `const field = document.createElement("dialog"); field.open = true;`,
};
for (const [what, make] of Object.entries(fields))
  test(`a page with ${what} stays, and offers to go`, async (t) => {
    const { page, garden, kitchen, click, at } = await opened(t, { inApp: true });
    const has = (text) => `document.body.innerText.includes(${JSON.stringify(text)})`;
    const offered = has("Open the session of the notification you clicked?");
    const button = `[...document.querySelectorAll("button")].find((each) => each.textContent === "Open")`;
    await page.browser.evaluate(`{ ${make} document.querySelector("main, body").append(field); }`);
    await click(kitchen);
    await page.browser.wait(offered);
    assert.ok((await at()).endsWith(garden));
    await page.browser.evaluate(`${button}.click()`);
    await page.browser.wait(`location.pathname.endsWith("/${kitchen}")`);
    await page.browser.wait(`!(${offered})`);
    assert.deepEqual(page.browser.errors, []);
  });

test("a conversation with a view open beside it stays, whatever that view holds", async (t) => {
  const { page, garden, kitchen, click, at, field } = await opened(t, { inApp: true });
  await page.open(`/at/w/${garden}/-/~side/pi.debug.session-info?app=pi.coding.app`);
  await page.browser.wait(`document.querySelector("[data-coding-view]") !== null`);
  // The address names the conversation alone once it has the focus.
  await page.browser.click(field);
  await page.browser.wait(`location.pathname.endsWith("/${garden}")`);
  assert.equal(
    await page.browser.evaluate(`document.querySelector("[data-coding-view] input") === null`),
    true,
  );
  await click(kitchen);
  await page.browser.wait(`document.body.innerText.includes("notification you clicked")`);
  assert.ok((await at()).endsWith(garden));
});

test("settings stay, and offer to go", async (t) => {
  const { page, garden, kitchen, click, at } = await opened(t, { inApp: true });
  await page.open(`/at/w/${garden}/settings`);
  await page.browser.wait(`location.pathname.startsWith("/w/")`);
  const before = await at();
  await click(kitchen);
  await page.browser.wait(`document.body.innerText.includes("notification you clicked")`);
  assert.equal(await at(), before);
});

test("the page stays when another window comes to the front while it asks", async (t) => {
  const { page, garden, kitchen, click, at } = await opened(t, { inApp: true });
  // Focused when it asks, no longer when the answer is there.
  await page.browser.evaluate("let asked = 0; document.hasFocus = () => asked++ === 0;");
  await click(kitchen);
  await page.browser.wait(`document.body.innerText.includes("notification you clicked")`);
  assert.ok((await at()).endsWith(garden));
});

test("a page that can be seen goes there when none has the focus, and a hidden one doesn't", async (t) => {
  const { page, garden, kitchen, click, at } = await opened(t, { inApp: true });
  await page.browser.evaluate(`{
    document.hasFocus = () => false;
    Object.defineProperty(document, "visibilityState", { configurable: true, get: () => window.seen ?? "hidden" });
  }`);
  await click(garden);
  await pause(2_500);
  await click(kitchen);
  await pause(2_500);
  assert.ok((await at()).endsWith(garden));
  await page.browser.evaluate(`window.seen = "visible"`);
  await click(kitchen);
  await page.browser.wait(`location.pathname.endsWith("/${kitchen}")`);
});

test("home goes there too", async (t) => {
  const { page, kitchen, click, field } = await opened(t, { inApp: true });
  await page.open("/");
  await page.browser.wait(`document.body.innerText.includes(${JSON.stringify(page.as.name)})`);
  await click(kitchen);
  await page.browser.wait(`location.pathname.endsWith("/${kitchen}")`);
  // Not only the address: the session itself is on screen, in place of home.
  await page.browser.wait(`document.querySelector(${JSON.stringify(field)}) !== null`);
});

test("the page opened by the click goes there too, and one click moves it once", async (t) => {
  const { page, garden, kitchen, click, at } = await opened(t, { inApp: true });
  // The app had no window: the click is there before the page.
  await page.browser.open("about:blank");
  await click(kitchen);
  await page.open(`/at/w/${garden}`);
  await page.browser.wait(`location.pathname.endsWith("/${kitchen}")`);
  await page.open(`/at/w/${garden}`);
  await page.browser.wait(`location.pathname.endsWith("/${garden}")`);
  await pause(1_000);
  assert.ok((await at()).endsWith(garden));
});

test("a browser's page stays where it is", async (t) => {
  const { garden, kitchen, click, at } = await opened(t, { inApp: false });
  await click(kitchen);
  await pause(1_500);
  assert.ok((await at()).endsWith(garden));
});
