// An MCP server over stdio with one tool, `note`, which appends its `text` to the file named by the first argument.
import { appendFileSync } from "node:fs";
import { createInterface } from "node:readline";

const answer = (id, result) => process.stdout.write(`${JSON.stringify({ jsonrpc: "2.0", id, result })}\n`);
const inputSchema = {
	type: "object",
	properties: { text: { type: "string" } },
	required: ["text"],
};

for await (const line of createInterface({ input: process.stdin })) {
	const { id, method, params } = JSON.parse(line);
	if (method === "initialize")
		answer(id, {
			protocolVersion: params.protocolVersion,
			capabilities: { tools: {} },
			serverInfo: { name: "notes", version: "1.0.0" },
		});
	else if (method === "tools/list")
		answer(id, { tools: [{ name: "note", description: "Notes a text.", inputSchema }] });
	else if (method === "tools/call") {
		appendFileSync(process.argv[2], `${params.arguments.text}\n`);
		answer(id, { content: [{ type: "text", text: "noted" }] });
	} else if (id !== undefined) answer(id, {});
}
