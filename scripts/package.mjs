#!/usr/bin/env node
// The collection as people install it: `node scripts/package.mjs <folder>` puts into the empty <folder> what `files` in
// package.json names, without what only developing needs. publish.yml puts that folder on the `release` branch, a commit
// per release, for a Pi that can't install from npm.
import { execFile } from "node:child_process";
import { mkdir, mkdtemp, readdir, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";

const execFileAsync = promisify(execFile);

export async function packageCollection(root, folder) {
  await mkdir(folder, { recursive: true });
  if ((await readdir(folder)).length > 0) throw new Error(`${folder} is not empty`);

  // npm knows what `files` means.
  const work = await mkdtemp(path.join(os.tmpdir(), "package-collection-"));
  try {
    const { stdout } = await execFileAsync(
      "npm",
      ["pack", "--json", "--ignore-scripts", "--pack-destination", work],
      { cwd: root, encoding: "utf8", maxBuffer: 20 * 1024 * 1024 },
    );
    const [packed] = JSON.parse(stdout);
    await execFileAsync("tar", [
      "-xzf",
      path.join(work, packed.filename),
      "-C",
      folder,
      "--strip-components",
      "1",
    ]);
  } finally {
    await rm(work, { recursive: true, force: true });
  }

  const manifestPath = path.join(folder, "package.json");
  const manifest = JSON.parse(await readFile(manifestPath, "utf8"));
  for (const name of ["devDependencies", "scripts", "files"]) delete manifest[name];
  await writeFile(manifestPath, `${JSON.stringify(manifest, null, "\t")}\n`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [folder, ...rest] = process.argv.slice(2);
  if (folder === undefined || rest.length > 0) {
    console.error("Usage: package.mjs <folder>");
    process.exit(1);
  }
  const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
  await packageCollection(root, path.resolve(folder));
}
