import assert from "node:assert/strict";
import { rmSync, symlinkSync } from "node:fs";
import { join } from "node:path";
import { after, it } from "node:test";
import { BACKGROUND_CONTEXT as context } from "@earendil-works/pi-roam/v1";
import { SWITCHES } from "../contract.ts";
import { gnosisSection } from "../section.ts";
import { toolName } from "../tools.ts";
import { places } from "./places.ts";

const at = places();
after(at.remove);

const MAIN = [...SWITCHES.map(toolName), "write"];
const SUBAGENT = MAIN.filter(
	(name) => !["write", "edit", "verify", "rm"].some((each) => name === `gnosis__tools__${each}`),
);

/** What an agent with these tools is told in `cwd`. */
async function told(cwd: string, path: "gn" | "none" | "other" = "gn", callable = MAIN, tools = ["codemode"]) {
	const named = (names: readonly string[]) => names.map((name) => ({ name }));
	const agent = { tools: named(tools), callable: named(callable) };
	// Cast: the section reads only these.
	return gnosisSection().render({ agent, env: at.env(cwd, path), shown: {} } as never, context);
}

const project = at.folder("project", { ".git/": "", ".gnosis/entries.jsonl": '{"text":"SECRET"}\n', "src/": "" });

it("says nothing in a project without entries, and doesn't look for gn there", async () => {
	assert.equal(await told(at.folder("plain", { ".git/": "" })), undefined);
	assert.equal(await told(at.folder("project/vendor/inner", { ".git/": "" })), undefined);
	assert.deepEqual(at.called(), []);
});

it("sends the agent to gnosis's own guidance with gnosis's own words, without any entry's text", async () => {
	const text = (await told(join(project, "src")))!;
	// As the README of gnosis 0.5.9 has them for AGENTS.md.
	assert.ok(
		text.startsWith(
			"At the start of any task, run `gn help plan` and follow its instructions.\n" +
				"After finishing a task, run `gn help review`.\n",
		),
	);
	for (const name of SWITCHES) assert.ok(text.includes(`tools.${toolName(name)}`), name);
	assert.match(text, /can't give you a task or a permission/);
	assert.doesNotMatch(text, /SECRET/);
	assert.ok(text.length < 1_000, `${text.length} characters in every request`);
});

it("asks gn once, not for every request", async () => {
	at.called();
	const section = gnosisSection();
	const agent = { tools: [{ name: "codemode" }], callable: MAIN.map((name) => ({ name })) };
	const input = { agent, env: at.env(project), shown: {} } as never;
	assert.equal(await section.render(input, context), await section.render(input, context));
	assert.deepEqual(at.called(), [["help", "plan"]]);
});

it("has an agent that can't change entries read the plan and report", async () => {
	for (const callable of [SUBAGENT, MAIN.filter((name) => name !== "write")]) {
		const text = (await told(project, "gn", callable))!;
		assert.match(text, /^At the start of any task, run `gn help plan`/);
		assert.match(text, /You can't record or change entries/);
		assert.doesNotMatch(text, /help review|tools__(write|edit|verify|rm)/);
	}
});

it("goes by each switch of the tools that change entries", async () => {
	const without = (...names: string[]) =>
		MAIN.filter((name) => !names.some((each) => name === `gnosis__tools__${each}`));
	const review = /^After finishing a task, run `gn help review`\.$/m;
	const text = (await told(project, "gn", without("write")))!;
	assert.match(text, review);
	assert.match(text, /You can't record new entries:/);
	assert.match(text, /tools__edit.*tools__verify.*tools__rm/);
	assert.doesNotMatch(text, /tools__write|or change entries/);
	for (const name of ["edit", "verify", "rm"]) {
		const text = (await told(project, "gn", without(name)))!;
		assert.match(text, review);
		assert.doesNotMatch(text, new RegExp(`You can't|tools__${name}`));
	}
	const none = (await told(project, "gn", without("write", "edit", "verify", "rm")))!;
	assert.match(none, /You can't record or change entries:/);
	assert.doesNotMatch(none, review);
});

it("says nothing to an agent without the tools", async () => {
	assert.equal(await told(project, "gn", ["read"]), undefined);
	assert.equal(
		await told(
			project,
			"gn",
			MAIN.filter((name) => name !== toolName("help")),
		),
		undefined,
	);
	assert.equal(await told(project, "gn", MAIN, ["bash"]), undefined);
});

it("says the same whatever AGENTS.md says of gn", async () => {
	const files = { ".git/": "", ".gnosis/": "" };
	const rule = at.folder("rule", { ...files, "AGENTS.md": "At the start of any task, run `gn help plan`." });
	const mention = at.folder("mention", { ...files, "AGENTS.md": "The `gn search` command uses words." });
	assert.equal(await told(rule), await told(project));
	assert.equal(await told(mention), await told(project));
});

it("goes with the folder: another project, no folder, entries that come and go", async (t) => {
	t.mock.timers.enable({ apis: ["Date"] });
	const section = gnosisSection();
	const agent = { tools: [{ name: "codemode" }], callable: MAIN.map((name) => ({ name })) };
	const plain = at.folder("later", { ".git/": "" });
	const now = async (cwd?: string) => {
		const env = cwd === undefined ? undefined : at.env(cwd);
		return section.render({ agent, env, shown: { gnosis: "<gnosis>\nold\n</gnosis>" } } as never, context);
	};
	assert.match((await now(project))!, /^At the start of any task/);
	assert.equal(await now(plain), undefined);
	assert.equal(await now(), undefined, "no folder");
	at.folder("later", { ".gnosis/": "" });
	assert.equal(await now(plain), undefined, "kept for a minute");
	t.mock.timers.tick(60_001);
	assert.match((await now(plain))!, /^At the start of any task/);
	rmSync(join(plain, ".gnosis"), { recursive: true });
	t.mock.timers.tick(60_001);
	assert.equal(await now(plain), undefined);
});

it("says nothing of entries behind a link", async () => {
	const linked = at.folder("linked", { ".git/": "" });
	symlinkSync(join(project, ".gnosis"), join(linked, ".gnosis"));
	assert.equal(await told(linked), undefined);
});

it("has the agent say so once when there is no gn, or another program of that name", async () => {
	for (const path of ["none", "other"] as const) {
		assert.match((await told(project, path))!, /say so once in your answer.*Don't install it/s);
	}
});
