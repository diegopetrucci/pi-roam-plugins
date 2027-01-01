#!/usr/bin/env node
// Copies files of shared/subagent into the plugins that use it, so that each plugin ships alone. `--check` only compares.
import { mkdir, readdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const READ_ONLY = [
  "consultation.ts",
  "inspect.ts",
  "model-preferences.ts",
  "models.ts",
  "read-only-bash.ts",
  "subagent.ts",
];
/** The files of shared/subagent each plugin gets. */
const COPIES = {
  "code-reviewer": READ_ONLY,
  contrarian: READ_ONLY,
  developer: ["consultation.ts", "subagent.ts"],
  oracle: READ_ONLY,
};

const check = process.argv.includes("--check");
const problems = [];

const source = path.join(root, "shared", "subagent");
for (const [plugin, files] of Object.entries(COPIES)) {
  const target = path.join(root, "plugins", plugin, "shared");
  await mkdir(target, { recursive: true });
  for (const file of await readdir(target))
    if (!files.includes(file)) problems.push(`plugins/${plugin}/shared/${file} is no copy`);
  for (const file of files) {
    const wanted = await readFile(path.join(source, file), "utf8");
    const copy = path.join(target, file);
    if ((await readFile(copy, "utf8").catch(() => undefined)) === wanted) continue;
    if (check)
      problems.push(`plugins/${plugin}/shared/${file} differs from shared/subagent/${file}`);
    else await writeFile(copy, wanted);
  }
}

if (problems.length > 0) {
  console.error(
    `${problems.join("\n")}\nEdit the files in shared/, then run \`npm run sync:shared\`.`,
  );
  process.exitCode = 1;
}
