import assert from "node:assert/strict";
import { it } from "node:test";
import { fileURLToPath } from "node:url";
import { runRole } from "../../../shared/subagent/test/run-role.ts";

const NAMESPACE = "code_reviewer__tools";

it("asks a model of another provider, which can read and use MCP but change nothing", async () => {
	const { probes, answer, subagent, providers } = await runRole({
		root: fileURLToPath(new URL("../", import.meta.url)),
		tool: `${NAMESPACE}__review`,
		runsOn: "elsewhere",
		probes: {
			files: `tools.${NAMESPACE}__files({})`,
			search: `tools.${NAMESPACE}__search({ pattern: "nowhere" })`,
			run: `tools.${NAMESPACE}__run({ command: "pwd" })`,
			commit: `tools.${NAMESPACE}__run({ command: "git commit" })`,
			bash: 'tools.bash({ command: "true" })',
			write: 'tools.write({ path: "x", content: "x" })',
			again: `tools.${NAMESPACE}__review({ task: "x" })`,
			addServer: "tools.pi__mcp__server__make({})",
		},
	});
	assert.match(probes.files!, /notes/, "it works in the folder it was given");
	assert.equal(answer.answer, "Checked.");
	assert.match(subagent.name, /^Code reviewer: /);
	assert.equal(subagent.archived, true);
	assert.deepEqual(subagent.model, { provider: providers.elsewhere, model: "faux-thinking", thinking: "high" });
	const refused = Object.keys(probes).filter((name) => probes[name]!.startsWith("REFUSED"));
	assert.deepEqual(refused, ["commit", "bash", "write", "again", "addServer"], JSON.stringify(probes));
});
