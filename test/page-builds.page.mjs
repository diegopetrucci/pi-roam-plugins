// Builds each plugin's page code as Pi Roam does and loads it on a stand-in page. The plugins' own page tests import the
// source directly, so they miss what only the build refuses, such as an import that Pi Roam doesn't provide.
import assert from "node:assert/strict";
import { existsSync, readdirSync } from "node:fs";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { BACKGROUND_CONTEXT as context } from "@earendil-works/pi-roam/v1";
import { builtInPlugin, ids } from "@earendil-works/pi-roam/v1/testing";
import { pageStandIns } from "@earendil-works/pi-roam/v1/testing/page";

const plugins = fileURLToPath(new URL("../plugins/", import.meta.url));

for (const name of readdirSync(plugins)) {
  if (!existsSync(path.join(plugins, name, "web.tsx"))) continue;
  test(`plugins/${name} has page code that Pi Roam can build and load`, async () => {
    // `builtIns` takes folders under Pi Roam's own plugins: this one is given by its path from there.
    const folder = path.relative(builtInPlugin("."), path.join(plugins, name));
    const page = await pageStandIns(
      {
        tree: { workspace: ids.workspace("pi"), kind: ids.kind("pi.things.pi"), name: "Root" },
        builtIns: ["things", "transcript", "mentions", "preferences", folder],
      },
      context,
    );
    assert.deepEqual(page.errors, []);
    await page.close(context);
  });
}
