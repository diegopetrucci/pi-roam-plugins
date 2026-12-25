import assert from "node:assert/strict";
import { it } from "node:test";
import { fileURLToPath } from "node:url";
import { runRole } from "../../../shared/subagent/test/run-role.ts";

const NAMESPACE = "oracle__tools";

it("asks the strongest model of the same provider, which can read and use MCP but change nothing", async () => {
	const { probes, answer, subagent, providers } = await runRole({
		root: fileURLToPath(new URL("../", import.meta.url)),
		tool: `${NAMESPACE}__ask`,
		runsOn: "here",
		probes: {
			files: `tools.${NAMESPACE}__files({})`,
			search: `tools.${NAMESPACE}__search({ pattern: "nowhere" })`,
			run: `tools.${NAMESPACE}__run({ command: "pwd" })`,
			commit: `tools.${NAMESPACE}__run({ command: "git commit" })`,
			bash: 'tools.bash({ command: "true" })',
			write: 'tools.write({ path: "x", content: "x" })',
			again: `tools.${NAMESPACE}__ask({ task: "x" })`,
			addServer: "tools.pi__mcp__server__make({})",
		},
	});
	assert.equal(answer.answer, "Checked.");
	assert.match(subagent.name, /^oracle-/);
	assert.equal(subagent.archived, true);
	assert.deepEqual(subagent.model, { provider: providers.here, model: "faux-thinking", thinking: "xhigh" });
	const refused = Object.keys(probes).filter((name) => probes[name]!.startsWith("REFUSED"));
	assert.deepEqual(refused, ["commit", "bash", "write", "again", "addServer"], JSON.stringify(probes));
});
