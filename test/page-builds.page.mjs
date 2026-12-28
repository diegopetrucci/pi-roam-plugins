// Opens the app in a browser with every plugin installed, their page code built as Pi Roam builds it. The plugins' own
// page tests bundle the source themselves, so they miss what only that build refuses, such as an import that Pi Roam
// doesn't provide. One plugin whose page code doesn't build keeps every plugin of this repository from loading.
import assert from "node:assert/strict";
import { existsSync, readdirSync } from "node:fs";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { BACKGROUND_CONTEXT as context } from "@earendil-works/pi-roam/v1";
import { DESKTOP, openPage, owner } from "@earendil-works/pi-roam/v1/testing";

const root = fileURLToPath(new URL("../plugins/", import.meta.url));
const plugins = readdirSync(root)
  .map((name) => path.join(root, name))
  .filter((folder) => existsSync(path.join(folder, "web.tsx")));

test("every plugin has page code that Pi Roam can build and load", async (t) => {
  assert.notEqual(plugins.length, 0);
  const page = await openPage({ plugins, as: owner, viewport: DESKTOP }, context);
  t.after(() => page.close(context));
  await page.open("/");
  // The app is drawn once the plugins' page code has loaded, or failed to.
  await page.browser.wait(`document.body.innerText.includes(${JSON.stringify(page.as.name)})`);
  assert.deepEqual(page.browser.errors, []);
  assert.deepEqual(page.server.errors, []);
});
