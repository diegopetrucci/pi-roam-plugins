import assert from "node:assert/strict";
import {
	existsSync,
	mkdirSync,
	mkdtempSync,
	readFileSync,
	realpathSync,
	rmSync,
	symlinkSync,
	writeFileSync,
} from "node:fs";
import { homedir, tmpdir } from "node:os";
import { join, relative, resolve } from "node:path";
import { after, before, it } from "node:test";
import { pathToFileURL } from "node:url";
import { BACKGROUND_CONTEXT as context } from "@earendil-works/pi-roam/v1";
import { createCodingTools, NodeExecutionEnv } from "@earendil-works/pi-roam/v1/worker";
import { fileTools } from "../files.ts";

const [write, edit] = fileTools("developer__tools");
let root: string;
let folder: string;
let outside: string;

const call = (tool: typeof write, args: object, cwd = folder, installed = createCodingTools().tools!) => {
	const registry = { extension: (name: string) => (name === "pi.tools.coding" ? { tools: installed } : undefined) };
	// Cast: the tools read only the environment and the session's tools.
	return tool!.execute(args, { env: new NodeExecutionEnv({ cwd }), registry } as never, context);
};
const change = { edits: [{ oldText: "one", newText: "two" }] };

before(() => {
	root = realpathSync(mkdtempSync(join(tmpdir(), "developer-")));
	folder = join(root, "work");
	outside = join(root, "work-other");
	mkdirSync(join(folder, "src"), { recursive: true });
	mkdirSync(outside);
	writeFileSync(join(outside, "kept.txt"), "one");
	symlinkSync(outside, join(folder, "out"));
	symlinkSync(join(outside, "kept.txt"), join(folder, "out.txt"));
	symlinkSync(join(outside, "new.txt"), join(folder, "nowhere.txt"));
	symlinkSync(join(folder, "src"), join(folder, "in"));
	symlinkSync(folder, join(root, "alias"));
	// `it's.txt` is no file, but `edit` would find this.
	symlinkSync(join(outside, "kept.txt"), join(folder, "it\u2019s.txt"));
	writeFileSync(join(folder, "that\u2019s.txt"), "one");
});
after(() => rmSync(root, { recursive: true, force: true }));

it("changes files inside the folder, new ones, through links and in the folder itself being a link", async () => {
	for (const path of ["a.txt", "new/deep/a.txt", join(folder, "b.txt"), "in/c.txt", "src/../d.txt", "..e.txt"]) {
		await call(write, { path, content: "one" });
		const { structuredOutput } = await call(edit, { path, ...change });
		assert.match((structuredOutput as { output: string }).output, /replaced 1 block/, path);
		assert.equal(readFileSync(resolve(folder, path), "utf8"), "two", path);
	}
	await call(write, { path: join(folder, "f.txt"), content: "one" }, join(root, "alias"));
	assert.ok(existsSync(join(folder, "f.txt")));
	await call(edit, { path: "that's.txt", ...change });
	assert.equal(readFileSync(join(folder, "that\u2019s.txt"), "utf8"), "two", "a name that differs a little");
});

it("refuses everything outside it", async () => {
	const paths = [
		"../work-other/kept.txt",
		join(outside, "kept.txt"),
		pathToFileURL(join(outside, "kept.txt")).href,
		"out/kept.txt",
		"out.txt",
		"src/../../work-other/kept.txt",
		`~/${relative(homedir(), join(outside, "kept.txt"))}`,
	];
	for (const path of paths) {
		await assert.rejects(call(write, { path, content: "x" }), /outside the working folder/, path);
		await assert.rejects(call(edit, { path, ...change }), /outside the working folder/, path);
	}
	for (const path of ["../new.txt", "out/new/new.txt", `~/${relative(homedir(), join(outside, "new.txt"))}`])
		await assert.rejects(call(write, { path, content: "x" }), /outside the working folder/, path);
	await assert.rejects(call(write, { path: "nowhere.txt", content: "x" }), /leads nowhere/);
	await assert.rejects(call(edit, { path: "it's.txt", ...change }), /outside the working folder/);
	await assert.rejects(call(write, { path: join(outside, "new.txt"), content: "x" }, "/"), /a whole disk/);
	await assert.rejects(
		call(write, { path: "a.txt", content: "x" }, join(root, "gone")),
		/working folder can't be read/,
	);
	assert.equal(readFileSync(join(outside, "kept.txt"), "utf8"), "one");
	assert.ok(!existsSync(join(outside, "new.txt")) && !existsSync(join(outside, "new")));
});

it("goes with the session's own tools when they are switched off", async () => {
	await assert.rejects(call(write, { path: "g.txt", content: "x" }, folder, []), /switched off/);
	await assert.rejects(call(edit, { path: "a.txt", ...change }, folder, []), /switched off/);
	assert.ok(!existsSync(join(folder, "g.txt")));
});
