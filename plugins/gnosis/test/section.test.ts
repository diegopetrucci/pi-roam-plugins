import assert from "node:assert/strict";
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
const SUBAGENT = MAIN.filter((name) => name !== toolName("write"));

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

it("says when to search and record, without any entry's text", async () => {
	const text = (await told(join(project, "src")))!;
	assert.match(text, /before you change anything.*tools\.gnosis__tools__search\(/s);
	assert.match(text, /tools\.gnosis__tools__write/);
	assert.doesNotMatch(text, /SECRET/);
	assert.ok(text.length < 1_200, `${text.length} characters in every request`);
});

it("asks gn once, not for every request", async () => {
	at.called();
	const section = gnosisSection();
	const agent = { tools: [{ name: "codemode" }], callable: MAIN.map((name) => ({ name })) };
	const input = { agent, env: at.env(project), shown: {} } as never;
	assert.equal(await section.render(input, context), await section.render(input, context));
	assert.deepEqual(at.called(), [["help", "plan"]]);
});

it("leaves recording to an agent that can", async () => {
	for (const callable of [SUBAGENT, MAIN.filter((name) => name !== "write")]) {
		const text = (await told(project, "gn", callable))!;
		assert.match(text, /You can't record entries/);
		assert.doesNotMatch(text, /tools__write/);
	}
});

it("says nothing to an agent without the tools", async () => {
	assert.equal(await told(project, "gn", ["read"]), undefined);
	assert.equal(await told(project, "gn", MAIN, ["bash"]), undefined);
});

it("only names the tools where AGENTS.md says when to use gn", async () => {
	const says = { ".git/": "", ".gnosis/": "", "sub/": "" };
	const rule = "At the start of any task, run `gn help plan`.";
	const inProject = at.folder("explained", { ...says, "AGENTS.md": rule });
	const text = (await told(join(inProject, "sub")))!;
	assert.match(text, /^This project's instructions say when/);
	assert.ok(text.length < 400, `${text.length} characters`);
	const above = join(at.folder("above", { "CLAUDE.md": rule, "repo/.git/": "", "repo/.gnosis/": "" }), "repo");
	assert.match((await told(above))!, /^This project's instructions/);
	const mentions = at.folder("mentions", { ...says, "AGENTS.md": "Commit gnosis entries with the work." });
	assert.match((await told(mentions))!, /Once you have a plan/);
	const shadowed = at.folder("shadowed", { ...says, "AGENTS.md": "Be nice.", "CLAUDE.md": rule });
	assert.match((await told(shadowed))!, /Once you have a plan/);
});

it("has the main agent tell the person once when there is no gn, or another program of that name", async () => {
	for (const path of ["none", "other"] as const) {
		assert.match((await told(project, path))!, /tell the person once.*Don't install it/s);
		assert.equal(await told(project, path, SUBAGENT), undefined);
	}
});
