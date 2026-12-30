import assert from "node:assert/strict";
import { access, mkdtemp, readdir, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { packageCollection } from "../scripts/package.mjs";

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));

async function temporaryFolder(t) {
  const folder = await mkdtemp(path.join(os.tmpdir(), "package-test-"));
  t.after(() => rm(folder, { recursive: true, force: true }));
  return folder;
}

test("the package holds every plugin and nothing only developing needs", async (t) => {
  const folder = await temporaryFolder(t);
  await packageCollection(root, folder);

  assert.deepEqual((await readdir(folder)).sort(), [
    "CHANGELOG.md",
    "LICENSE",
    "README.md",
    "package.json",
    "plugins",
  ]);
  const plugins = (await readdir(path.join(root, "plugins"), { withFileTypes: true }))
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name);
  assert.ok(plugins.length > 0);
  for (const plugin of plugins) {
    await access(path.join(folder, "plugins", plugin, "plugin.json"));
    await assert.rejects(access(path.join(folder, "plugins", plugin, "test")), { code: "ENOENT" });
  }

  const source = JSON.parse(await readFile(path.join(root, "package.json"), "utf8"));
  const manifest = JSON.parse(await readFile(path.join(folder, "package.json"), "utf8"));
  const { devDependencies: _dev, scripts: _scripts, files: _files, ...shipped } = source;
  assert.deepEqual(manifest, shipped);
});

test("a folder that isn't empty is refused", async (t) => {
  const folder = await temporaryFolder(t);
  await writeFile(path.join(folder, "mine.txt"), "mine");
  await assert.rejects(packageCollection(root, folder), /is not empty/);
  assert.deepEqual(await readdir(folder), ["mine.txt"]);
});
