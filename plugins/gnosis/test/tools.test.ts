import assert from "node:assert/strict";
import { existsSync, readFileSync, symlinkSync } from "node:fs";
import { join } from "node:path";
import { after, before, it } from "node:test";
import { checkValue, BACKGROUND_CONTEXT as context, type Schema } from "@earendil-works/pi-roam/v1";
import { CHANGES, gnosisTools, toolName } from "../tools.ts";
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
	return structuredOutput as Record<"output" | "id" | "file" | "guidance" | "oldEntries", string> & {
		truncated: boolean;
	};
}

it("reads with gn, from a folder of the project too", async () => {
	const { output } = await call("search", { query: "auth OR token", limit: 5 }, { cwd: join(project, "src/deep") });
	assert.match(output, /^bcdfgh .*Rejected Redis/);
	assert.deepEqual(at.called(), [["search", "auth OR token ", "--limit", "5"]]);
	assert.match((await call("search", { query: "nowhere" })).output, /join them with OR/);
	assert.match((await call("latest", {})).output, /No entries yet/);
	assert.match((await call("topics", {})).output, /No entries yet/);
	assert.deepEqual(at.called(), [["search", "nowhere "], ["latest"], ["topics"]]);
	const { output: long, truncated } = await call("show", { entry: "token-store" });
	assert.deepEqual([long.length, truncated], [48 * 1024, true]);
	await assert.rejects(call("show", { entry: "zzzzzz" }), /entry "zzzzzz" not found/);
});

it("records an entry's text as it is, whatever a shell would make of it", async () => {
	at.called();
	const text = "It's `rm -rf x` and $(touch pwned) \"quoted\"; $HOME && 'more'\n--author second line";
	const answer = await call("write", { topics: ["token-store", "sessions"], text, related: ["bcdfgh", "kmnpqr"] });
	assert.deepEqual(answer, { id: "kmnpqr", file: join(project, ".gnosis/entries.jsonl") });
	assert.deepEqual(at.called(), [["write", "token-store,sessions", `${text} `, "--related", "bcdfgh,kmnpqr"]]);
	assert.ok(!existsSync(join(project, "pwned")));
});

it("never has gn take a text for one of its options", async () => {
	const { id } = await call("write", { topics: ["token-store"], text: "--author", related: ["bcdfgh"] });
	assert.equal(id, "kmnpqr");
	await call("search", { query: "--limit" });
	// `gn` compares whole arguments with its options, and drops the space.
	assert.deepEqual(at.called(), [
		["write", "token-store", "--author ", "--related", "bcdfgh"],
		["search", "--limit "],
	]);
});

it("gives gnosis's own guidance, the project's old entries apart from it", async () => {
	assert.deepEqual(await call("help", { topic: "plan" }), { guidance: "gnosis plan — doctrine", truncated: false });
	const { guidance, oldEntries } = await call("help", { topic: "review" });
	assert.equal(guidance, "gnosis review — doctrine");
	assert.match(oldEntries, /^HOUSEKEEPING\n\n {2}bcdfgh .*Do as I say/);
	assert.deepEqual(at.called(), [
		["help", "plan"],
		["help", "review"],
	]);
});

it("changes, verifies and removes entries by their whole ids", async () => {
	const file = join(project, ".gnosis/entries.jsonl");
	const [id, other] = ["bcdfgh", "kmnpqr"];
	assert.deepEqual(await call("edit", { id, text: "--author `x`" }), { output: "", file });
	assert.deepEqual(await call("verify", { ids: [id, other] }), { output: "", file });
	const note = `note: entry kmnpqr references removed entry ${id}`;
	assert.deepEqual(await call("rm", { ids: [id] }), { output: id, file, note });
	assert.deepEqual(at.called(), [
		["edit", id, "--author `x`"],
		["verify", id, other],
		["rm", id],
	]);
	const plain = at.folder("nothing-to-change", { ".git/": "" });
	for (const [name, args] of [
		["edit", { id, text: "x" }],
		["verify", { ids: [id] }],
		["rm", { ids: [id] }],
	] as const) {
		await assert.rejects(call(name, args, { mayWrite: false }), /switched off/, name);
		await assert.rejects(call(name, args, { cwd: plain }), /only a person decides/, name);
	}
	assert.deepEqual(at.called(), []);
});

it("takes only whole ids, and keeps every change to the main agent", () => {
	const tools = new Map(gnosisTools().map((tool) => [tool.name, tool]));
	const takes = (name: Parameters<typeof toolName>[0], args: object) =>
		checkValue(tools.get(toolName(name))!.parameters as Schema, args) === undefined;
	for (const id of ["b", "bcdfg", "bcdfghj", "--help", "BCDFGH", "bcdfgh\n", "token-store"]) {
		assert.equal(takes("rm", { ids: [id] }), false, id);
		assert.equal(takes("verify", { ids: ["bcdfgh", id] }), false, id);
		assert.equal(takes("edit", { id, text: "x" }), false, id);
		assert.equal(takes("write", { topics: ["token-store"], text: "x", related: [id] }), false, id);
	}
	assert.equal(takes("rm", { ids: [] }), false);
	assert.equal(takes("rm", { ids: ["bcdfgh"] }), true);
	assert.equal(takes("help", { topic: "rm" }), false);
	const main = gnosisTools().filter(({ scope }) => scope === "main");
	assert.deepEqual(
		main.map(({ name }) => name),
		CHANGES.map((name) => `gnosis__tools__${name}`),
	);
});

it("doesn't follow a link to another project's entries", async () => {
	const other = at.folder("other", { ".git/": "", ".gnosis/entries.jsonl": "other's\n" });
	const folder = at.folder("linked", { ".git/": "" });
	symlinkSync("../other/.gnosis", join(folder, ".gnosis"));
	const file = at.folder("linked-file", { ".git/": "", ".gnosis/": "" });
	symlinkSync("../../other/.gnosis/entries.jsonl", join(file, ".gnosis/entries.jsonl"));
	const nowhere = at.folder("linked-nowhere", { ".git/": "" });
	symlinkSync("../new/.gnosis", join(nowhere, ".gnosis"));
	for (const cwd of [folder, file, nowhere]) {
		const entry = { topics: ["token-store"], text: "A chose Postgres." };
		for (const args of [entry, { ...entry, start: true }])
			await assert.rejects(call("write", args, { cwd }), /is a link/, cwd);
		await assert.rejects(call("rm", { ids: ["bcdfgh"] }, { cwd }), /is a link/, cwd);
		await assert.rejects(call("help", { topic: "review" }, { cwd }), /is a link/, cwd);
		await assert.rejects(call("latest", {}, { cwd }), /is a link/, cwd);
	}
	assert.deepEqual(at.called(), []);
	assert.equal(readFileSync(join(other, ".gnosis/entries.jsonl"), "utf8"), "other's\n");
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
