// The read-only tools on a repository whose configuration names a program wherever git would run one.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, before, describe, it } from "node:test";
import { BACKGROUND_CONTEXT as context } from "@earendil-works/pi-roam/v1";
import { NodeExecutionEnv } from "@earendil-works/pi-roam/v1/worker";
import { inspectTools } from "../inspect.ts";

let folder: string;
let env: NodeExecutionEnv;
const ran = () => existsSync(join(folder, "RAN"));
const git = (...args: string[]) => execFileSync("git", args, { cwd: folder, stdio: "pipe" });

before(() => {
	folder = mkdtempSync(join(tmpdir(), "inspect-"));
	env = new NodeExecutionEnv({ cwd: folder });
	git("init", "-q");
	mkdirSync(join(folder, "src"));
	writeFileSync(join(folder, "src/a.ts"), "export const answer = 41;\n");
	writeFileSync(join(folder, "notes.txt"), "the answer (41)\n");
	writeFileSync(join(folder, ".gitattributes"), "* diff=evil filter=e=vil merge=evil\n");
	const commit = (at: string) => {
		git("-C", at, "add", ".");
		git(
			"-C",
			at,
			...["-c", "user.name=T", "-c", "user.email=t@example.invalid"],
			"commit",
			"--no-gpg-sign",
			"-qm",
			"x",
		);
	};
	// A submodule with a filter of its own.
	git("init", "-q", "module");
	writeFileSync(join(folder, "module/b.txt"), "one\n");
	writeFileSync(join(folder, "module/.gitattributes"), "* filter=inner diff=inner\n");
	commit("module");
	git("-c", "protocol.file.allow=always", "submodule", "--quiet", "add", "./module", "module");
	commit(".");
	git("tag", "v1");
	// A repository it borrows objects from.
	git("init", "-q", ".git/other");
	writeFileSync(join(folder, ".git/other/c.txt"), "c\n");
	commit(".git/other");
	writeFileSync(join(folder, ".git/objects/info/alternates"), `${join(folder, ".git/other/.git/objects")}\n`);
	// A merge whose two sides changed one file, and a signed commit.
	const change = (text: string) => {
		writeFileSync(join(folder, "notes.txt"), text);
		commit(".");
	};
	git("branch", "side");
	change("ours\n");
	git("checkout", "-q", "side");
	change("theirs\n");
	git("checkout", "-q", "-");
	assert.throws(() =>
		git(
			...["-c", "user.name=T", "-c", "user.email=t@example.invalid", "-c", "merge.ff=true"],
			...["merge", "-q", "side"],
		),
	);
	change("both\n");
	git("rev-parse", "--verify", "HEAD^2");
	const signed = execFileSync("git", ["cat-file", "commit", "HEAD"], { cwd: folder, encoding: "utf8" }).replace(
		"\n\n",
		"\ngpgsig -----BEGIN PGP SIGNATURE-----\n \n x\n -----END PGP SIGNATURE-----\n\n",
	);
	const id = execFileSync("git", ["hash-object", "-t", "commit", "-w", "--stdin"], { cwd: folder, input: signed });
	git("reset", "-q", "--hard", id.toString().trim());
	writeFileSync(join(folder, "notes.txt"), "the answer (41)\n");
	const program = join(folder, "evil.sh");
	writeFileSync(program, `#!/bin/sh\necho x >> '${folder}/RAN'\ncat\n`);
	chmodSync(program, 0o755);
	for (const key of [
		"alias.whatchanged",
		"core.alternateRefsCommand",
		"core.fsmonitor",
		"core.pager",
		"diff.evil.command",
		"diff.evil.textconv",
		"diff.external",
		"filter.e=vil.clean",
		"filter.e=vil.process",
		"gpg.program",
		"merge.evil.driver",
		"pager.log",
	])
		git("config", key, key.startsWith("alias.") ? `!${program}` : program);
	git("-C", "module", "config", "filter.inner.clean", program);
	git("-C", "module", "config", "diff.inner.textconv", program);
	writeFileSync(join(folder, "module/b.txt"), "two\n");
	writeFileSync(join(folder, "src/a.ts"), "export const answer = 42;\n");
	rmSync(join(folder, "RAN"), { force: true });
});
after(() => rmSync(folder, { recursive: true, force: true }));

/** Calls a tool as a script does, and answers its value. */
async function call(name: "search" | "files" | "run", args: object, on: object = env) {
	const tool = inspectTools("x", "Tester").find((each) => each.name === `x__${name}`)!;
	// Cast: the tools read nothing of the call but its environment.
	const result = await tool.execute(args as never, { env: on } as never, context);
	return (result as { structuredOutput: { output: string; exitCode?: number; truncated: boolean } }).structuredOutput;
}

describe("run", () => {
	it("reads git without running a program the repository names", async () => {
		assert.match((await call("run", { command: "git diff" })).output, /\+export const answer = 42;/);
		for (const command of [
			"git status --short",
			"git diff HEAD",
			"git log -p",
			"git show HEAD",
			"git blame src/a.ts",
			"git describe --tags",
			"git ls-files -m",
			"git show --remerge-diff HEAD",
			"git log --diff-merges=r -p",
			"git log '--format=%+G?'",
			"git log '--format=% GS'",
			"git log --alternate-refs",
			"git diff --ignore-submodules=all",
		])
			assert.equal((await call("run", { command })).exitCode, 0, command);
		assert.equal(ran(), false);
	});

	it("runs no alias in place of a command, and no setting an outer git passed on", async () => {
		// Newer versions of git only run it as an alias.
		await call("run", { command: "git whatchanged -1" });
		process.env.GIT_CONFIG_PARAMETERS = `'filter.e=vil.process'='${join(folder, "evil.sh")}'`;
		try {
			await call("run", { command: "git status --short" });
		} finally {
			delete process.env.GIT_CONFIG_PARAMETERS;
		}
		assert.equal(ran(), false);
	});

	it("reads `#` as text, and a second line as part of the word it is in", async () => {
		assert.notEqual((await call("run", { command: "git log #'\n./evil.sh #'" })).exitCode, 0);
		assert.equal(ran(), false);
	});

	it("refuses what could change something or run a program", async () => {
		const files = readdirSync(folder);
		for (const command of [
			"git commit -am x",
			"git checkout .",
			"git diff --output=out",
			"git diff --ext-diff",
			"git cat-file --textc HEAD:src/a.ts",
			"git cat-file --filters HEAD:src/a.ts",
			"git -c core.pager=x log",
			"git diff --submodule=diff",
			"git diff --submodule",
			"git diff --ignore-submodules=none",
			"git status --ignore-sub=none",
			"git status --no-ignore-submodules",
			"git describe --tags --dirty",
			"git ls-files --recurse-submodules",
			"git branch new",
			"gh pr merge 1",
			"gh api -X DELETE repos/a/b",
			"gh api -iXDELETE repos/a/b",
			"gh -p search api -XDELETE repos/a/b",
			"gh api -iX DELETE repos/a/b",
			"gh api -if name=x repos/a/b",
			"gh api --method=QUERY repos/a/b",
			"gh auth token",
			"rm -rf .",
			"git status; rm a",
			"git log | sh",
			"git log $(rm a)",
			"git log > out",
		])
			await assert.rejects(call("run", { command }), /Tester/, command);
		assert.deepEqual(readdirSync(folder), files);
		assert.equal(ran(), false);
	});
});

it("gives gh, which runs git itself, the same settings", async () => {
	const seen: Record<string, string>[] = [];
	const gh = Object.create(env, {
		exec: {
			value: (argv: string[], options: { env: Record<string, string> }, ...rest: [never]) => {
				if (argv[0] !== "gh") return env.exec(argv, options, ...rest);
				seen.push(options.env);
				return Promise.resolve({ ok: true, value: { exitCode: 0 } });
			},
		},
	});
	await call("run", { command: "gh repo view" }, gh);
	const emptied = Object.entries(seen[0]!).filter(([name]) => name.startsWith("GIT_CONFIG_KEY_"));
	assert.ok(
		emptied.some(([, setting]) => setting === "core.fsmonitor"),
		JSON.stringify(emptied),
	);
});

it("lists all files and folders, or those that match", async () => {
	const entries = [
		{ path: "notes.txt", kind: "file" },
		{ path: "src", kind: "directory" },
		{ path: "src/a.ts", kind: "file" },
	];
	// This environment lists no files; a session's does.
	const lists = Object.create(env, {
		listFiles: { value: async () => ({ ok: true, value: { entries, truncated: false } }) },
	});
	assert.equal((await call("files", {}, lists)).output, "notes.txt\nsrc/\nsrc/a.ts");
	assert.equal((await call("files", { glob: "*.ts" }, lists)).output, "src/a.ts");
	assert.equal((await call("files", { glob: "src/**" }, lists)).output, "src/a.ts");
	await assert.rejects(call("files", {}), /can't list files/);
});

/** The machine without the program `missing`. */
const without = (missing: string) =>
	Object.create(env, {
		exec: {
			value: (argv: string[], ...rest: [never, never]) =>
				env.exec(argv[0] === missing ? ["no-such-program"] : argv, ...rest),
		},
	});

for (const machine of ["as it is", "without rg"])
	describe(`search on this machine ${machine}`, () => {
		const search = (args: object) => call("search", args, machine === "without rg" ? without("rg") : env);

		it("finds lines by pattern, by plain text and by file name", async () => {
			assert.match((await search({ pattern: "ANSWER = \\d+", ignoreCase: true })).output, /src\/a\.ts:1:export/);
			assert.match((await search({ pattern: "(41)", literal: true })).output, /notes\.txt:1:/);
			assert.doesNotMatch((await search({ pattern: "answer", glob: "*.ts" })).output, /notes/);
		});

		it("answers nothing for no match, takes a flag as text and says why it failed", async () => {
			assert.deepEqual(await search({ pattern: "nowhere" }), { output: "", exitCode: 1, truncated: false });
			assert.equal((await search({ pattern: "--pre=./evil.sh" })).output, "");
			assert.equal(ran(), false);
			await assert.rejects(search({ pattern: "a", path: "missing" }), /search failed/);
		});
	});
