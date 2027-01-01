import assert from "node:assert/strict";
import { it } from "node:test";
import { fileURLToPath } from "node:url";
import { runRole } from "../../../shared/subagent/test/run-role.ts";

it("hands a task to a subagent on the same model, which can change files, run commands and use MCP", async () => {
	const { probes, answer, subagent, providers } = await runRole({
		root: fileURLToPath(new URL("../", import.meta.url)),
		tool: "developer__tools__implement",
		runsOn: "here",
		probes: {
			write: 'tools.developer__tools__write({ path: "made.txt", content: "one" })',
			edit: 'tools.developer__tools__edit({ path: "made.txt", edits: [{ oldText: "one", newText: "two" }] })',
			outside: `tools.developer__tools__write({ path: "../developer-outside-${process.pid}.txt", content: "one" })`,
			anywhere: `tools.write({ path: "../developer-outside-${process.pid}.txt", content: "one" })`,
			editAnywhere: 'tools.edit({ path: "made.txt", edits: [{ oldText: "two", newText: "one" }] })',
			bash: 'tools.bash({ command: "ls; cat made.txt" })',
			again: 'tools.developer__tools__implement({ task: "x" })',
			addServer: "tools.pi__mcp__server__make({})",
		},
	});
	assert.deepEqual(answer, { answer: "Checked.", model: "faux-1" });
	assert.match(subagent.name, /^Developer: /);
	assert.deepEqual([subagent.model.provider, subagent.model.model], [providers.here, "faux-1"]);
	assert.match(probes.bash!, /notes.*two/, "it works in the folder it was given");
	const refused = Object.keys(probes).filter((name) => probes[name]!.startsWith("REFUSED"));
	assert.deepEqual(refused, ["outside", "anywhere", "editAnywhere", "again", "addServer"], JSON.stringify(probes));
	assert.match(probes.outside!, /outside the working folder/);
});
