#!/usr/bin/env node
// Type-checks each plugin with its own tsconfig, then runs Pi Roam's own checker over the repository.
// `npm run --workspaces` and `pi-roam plugin check` both fail when there are no plugins yet.
import { spawnSync } from "node:child_process";
import { discoverPackages, findRoot } from "./release-workspace.mjs";

const root = await findRoot(process.cwd());
const plugins = (await discoverPackages(root)).filter((pkg) => !pkg.umbrella);

if (plugins.length === 0) {
  console.log("No plugins to check.");
  process.exit(0);
}

const commands = [
  ...plugins.map((plugin) => ["tsc", "-p", plugin.relative]),
  ["pi-roam", "plugin", "check", "."],
];
for (const [command, ...args] of commands) {
  console.log(`> ${command} ${args.join(" ")}`);
  const { status } = spawnSync(`node_modules/.bin/${command}`, args, {
    cwd: root,
    stdio: "inherit",
  });
  if (status !== 0) process.exitCode = 1;
}
