import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import test from "node:test";
import { getWorkspacePackageDefs, repoRoot } from "./workspace-package-helpers.mjs";

const PI_ROAM = "@earendil-works/pi-roam";
const readText = (relativePath) => readFileSync(path.join(repoRoot, relativePath), "utf8");
const readJson = (relativePath) => JSON.parse(readText(relativePath));

const root = readJson("package.json");
const plugins = getWorkspacePackageDefs().map(({ packageRoot }) => {
  const dir = path.basename(packageRoot);
  return {
    dir,
    packageJson: readJson(`plugins/${dir}/package.json`),
    pluginJson: readJson(`plugins/${dir}/plugin.json`),
    readme: readText(`plugins/${dir}/README.md`),
  };
});

/** Tracked and new files under `prefix`, with their git mode (new files have none). */
function repoFiles(prefix = ".") {
  const list = (...args) =>
    execFileSync("git", ["ls-files", "-z", ...args, "--", prefix], {
      cwd: repoRoot,
      encoding: "utf8",
    })
      .split("\0")
      .filter(Boolean);
  const tracked = list("--stage").map((line) => {
    const [info, file] = line.split("\t");
    return { file, mode: info.split(" ")[0] };
  });
  const untracked = list("--others", "--exclude-standard").map((file) => ({ file }));
  return [...tracked, ...untracked].filter(({ file }) => existsSync(path.join(repoRoot, file)));
}

const packedFiles = new Map(
  JSON.parse(
    execFileSync(
      "npm",
      [
        "pack",
        "--dry-run",
        "--ignore-scripts",
        "--json",
        ...(plugins.length > 0 ? ["--workspaces"] : []),
        "--include-workspace-root",
      ],
      { cwd: repoRoot, encoding: "utf8", maxBuffer: 64 * 1024 * 1024 },
    ),
  ).map((result) => [result.name, result.files.map((file) => file.path)]),
);

test("Pi Roam finds the same plugins as npm workspaces", () => {
  assert.deepEqual(root.workspaces, ["plugins/*"]);
  assert.deepEqual(root.chord, { plugins: root.workspaces });
});

test("the repository holds nothing Pi Roam refuses to install", () => {
  for (const { file, mode } of repoFiles()) {
    assert.notEqual(path.basename(file), ".npmrc", `${file}: a source may not configure npm`);
    assert.notEqual(mode, "120000", `${file}: a source may not hold symlinks`);
  }
});

for (const { dir, packageJson, pluginJson, readme } of plugins) {
  test(`plugins/${dir} has consistent names, versions and metadata`, () => {
    // The prefixed names are for a plugin whose unscoped npm name is taken.
    const prefixed = packageJson.name.startsWith("@");
    assert.equal(packageJson.name, `${prefixed ? "@diegopetrucci/" : ""}pi-roam-${dir}`);
    assert.equal(pluginJson.name, `${prefixed ? "diegopetrucci." : ""}${dir}`);
    assert.equal(pluginJson.version, packageJson.version);
    assert.equal(packageJson.type, "module");
    assert.equal(packageJson.license, "MIT");
    assert.ok(packageJson.keywords?.includes("pi-roam-plugin"));
    assert.deepEqual(packageJson.repository, {
      ...root.repository,
      directory: `plugins/${dir}`,
    });
    assert.deepEqual(packageJson.publishConfig, root.publishConfig);
    assert.deepEqual(packageJson.engines, root.engines);
  });

  test(`plugins/${dir} is checked against the Pi Roam version the repository uses`, () => {
    assert.equal(packageJson.peerDependencies?.[PI_ROAM], root.peerDependencies[PI_ROAM]);
    assert.deepEqual(packageJson.devDependencies, { [PI_ROAM]: root.devDependencies[PI_ROAM] });
  });

  test(`plugins/${dir} exports only its contracts`, () => {
    for (const target of Object.values(packageJson.exports ?? {})) {
      assert.match(target, /^\.\/contract(\.(server|worker|web))?\.ts$/);
    }
  });

  test(`plugins/${dir} ships all its files but its tests, alone and in the collection`, () => {
    const shipped = repoFiles(`plugins/${dir}`)
      .map(({ file }) => path.posix.relative(`plugins/${dir}`, file))
      .filter((file) => !file.startsWith("test/"))
      .sort();
    const prefix = `plugins/${dir}/`;
    assert.deepEqual([...packedFiles.get(packageJson.name)].sort(), shipped);
    assert.deepEqual(
      packedFiles
        .get(root.name)
        .filter((file) => file.startsWith(prefix))
        .map((file) => file.slice(prefix.length))
        .sort(),
      shipped,
    );
  });

  test(`plugins/${dir} README says how to install it`, () => {
    assert.ok(readme.includes(`pi-roam plugin install npm:${packageJson.name}\n`));
  });
}

test("the root README lists every plugin once, alphabetically within its section", () => {
  const sections = readText("README.md")
    .split(/^#{2,3} /m)
    .map((section) =>
      [...section.matchAll(/^- \[`([^`]+)`\]\(\.\/plugins\/([^)]+)\): /gm)].map(([, name, dir]) => {
        assert.equal(name, dir);
        return name;
      }),
    );
  for (const names of sections) assert.deepEqual(names, [...names].sort());
  assert.deepEqual(sections.flat().sort(), plugins.map(({ dir }) => dir).sort());
});

test("CI runs the lowest Node version the packages support", () => {
  const minimum = root.engines.node.replace(">=", "");
  assert.ok(readText(".github/workflows/ci.yml").includes(`- ${minimum}\n`));
  assert.equal(
    readText(".github/workflows/publish.yml").split(`node-version: ${minimum}\n`).length - 1,
    2,
  );
});
