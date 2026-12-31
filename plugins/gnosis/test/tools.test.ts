import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { after, before, it } from "node:test";
import { BACKGROUND_CONTEXT as context } from "@earendil-works/pi-roam/v1";
import { gnosisTools, toolName } from "../tools.ts";
import { places } from "./places.ts";

const at = places();
after(at.remove);

let project: string;
before(() => {
	project = at.folder("project", { ".git/": "", ".gnosis/entries.jsonl": "", "src/deep/": "" });
});

type Options = { readonly cwd?: string; readonly path?: "gn" | "none" | "other"; readonly mayWrite?: boolean };

/** What the tool answers a script. */
async function call(name: Parameters<typeof toolName>[0], args: object, options: Options = {}) {
	const { cwd = project, path = "gn", mayWrite = true } = options;
	const tool = gnosisTools().find((each) => each.name === toolName(name))!;
	const agent = { tools: [], callable: mayWrite ? [{ name: "write" }] : [] };
	// Cast: the tools read only the environment and the agent's tools.
	const api = { env: at.env(cwd, path), agent: async () => agent } as never;
	const { structuredOutput } = (await tool.execute(args, api, context)) as { structuredOutput: unknown };
	return structuredOutput as { output: string; truncated: boolean; id: string; file: string };
}

it("reads with gn, from a folder of the project too", async () => {
	const { output } = await call("search", { query: "auth OR token", limit: 5 }, { cwd: join(project, "src/deep") });
	assert.match(output, /^bcdfgh .*Rejected Redis/);
	assert.deepEqual(at.called(), [["search", "auth OR token", "--limit", "5"]]);
	assert.match((await call("search", { query: "nowhere" })).output, /join them with OR/);
	assert.match((await call("latest", {})).output, /No entries yet/);
	assert.match((await call("topics", {})).output, /No entries yet/);
	assert.deepEqual(at.called(), [["search", "nowhere"], ["latest"], ["topics"]]);
	const { output: long, truncated } = await call("show", { entry: "token-store" });
	assert.deepEqual([long.length, truncated], [48 * 1024, true]);
	await assert.rejects(call("show", { entry: "zzzzzz" }), /entry "zzzzzz" not found/);
});

it("records an entry's text as it is, whatever a shell would make of it", async () => {
	at.called();
	const text = "It's `rm -rf x` and $(touch pwned) \"quoted\"; $HOME && 'more'\n--author second line";
	const answer = await call("write", { topics: ["token-store", "sessions"], text, related: ["bcdfgh", "kmn"] });
	assert.deepEqual(answer, { id: "kmnpqr", file: join(project, ".gnosis/entries.jsonl") });
	assert.deepEqual(at.called(), [["write", "token-store,sessions", text, "--related", "bcdfgh,kmn"]]);
	assert.ok(!existsSync(join(project, "pwned")));
});

it("leaves a project without entries alone until a person asks for them", async () => {
	const plain = at.folder("plain", { ".git/": "" });
	const entry = { topics: ["token-store"], text: "We chose Postgres." };
	assert.match((await call("search", { query: "x" }, { cwd: plain })).output, /no \.gnosis folder in .*plain/);
	await assert.rejects(call("write", entry, { cwd: plain }), /only a person decides/);
	assert.deepEqual(at.called(), []);
	assert.ok(!existsSync(join(plain, ".gnosis")));
	const { file } = await call("write", { ...entry, start: true }, { cwd: plain });
	assert.ok(existsSync(file));
});

it("doesn't use the entries of a repository around this one, or of another worktree", async () => {
	const inner = at.folder("project/vendor/inner", { ".git": "gitdir: elsewhere\n" });
	assert.match((await call("search", { query: "x" }, { cwd: inner })).output, /no \.gnosis folder in .*inner/);
	const worktree = at.folder("worktree", { ".git": "gitdir: elsewhere\n", ".gnosis/entries.jsonl": "" });
	const { file } = await call("write", { topics: ["token-store"], text: "x" }, { cwd: worktree });
	assert.equal(file, join(worktree, ".gnosis/entries.jsonl"));
});

it("says where gn comes from when the machine has none", async () => {
	await assert.rejects(call("search", { query: "x" }, { path: "none" }), /gn.*skorokithakis\/gnosis/s);
});

it("records nothing where the agent may write no files", async () => {
	at.called();
	await assert.rejects(call("write", { topics: ["token-store"], text: "x" }, { mayWrite: false }), /switched off/);
	assert.deepEqual(at.called(), []);
});
