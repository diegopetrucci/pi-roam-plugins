// Runs a plugin's tool in a real session: its main agent and the subagent it starts answer from scripts, and both write
// what they saw through a connected MCP server.
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import {
	type Ctx,
	BACKGROUND_CONTEXT as context,
	type PiRoamPrincipal,
	sessionOf,
	until,
} from "@earendil-works/pi-roam/v1";
import { McpServerKind } from "@earendil-works/pi-roam/v1/mcp";
import { makeThing, makeWorkspace, Things } from "@earendil-works/pi-roam/v1/server";
import { SessionControl, SessionWorkspace } from "@earendil-works/pi-roam/v1/sessions";
import {
	callAnswer,
	ids,
	owner,
	TEST_MODEL_PROVIDER,
	testModelProvider,
	testServer,
	within,
} from "@earendil-works/pi-roam/v1/testing";

const MCP_SERVER = fileURLToPath(new URL("mcp-server.mjs", import.meta.url));

export type Seen = {
	/** Each of `probes` as the subagent got it: what it answered, or `REFUSED` with why. */
	readonly probes: Readonly<Record<string, string>>;
	/** What the plugin's tool answered the main agent. */
	readonly answer: { readonly answer: string; readonly model: string };
	/** The subagent as Pi Roam lists it afterwards. */
	readonly subagent: {
		readonly name: string;
		readonly archived?: boolean;
		readonly model: { readonly provider: string; readonly model: string; readonly thinking: string };
	};
	/** The two model providers: the main agent's, on `faux-1`, and another. */
	readonly providers: { readonly here: string; readonly elsewhere: string };
};

/** Calls `tool` of the plugin in `root`; the subagent, on the provider `runsOn`, evaluates each of `probes`. */
export async function runRole({
	root,
	tool,
	runsOn,
	probes,
}: {
	root: string;
	tool: string;
	runsOn: "here" | "elsewhere";
	probes: Readonly<Record<string, string>>;
}): Promise<Seen> {
	const folder = mkdtempSync(join(tmpdir(), "run-role-"));
	const notes = join(folder, "notes");
	writeFileSync(notes, "");
	const t = await testServer({ plugins: [root, TEST_MODEL_PROVIDER] }, context);
	const asServer = <T>(fn: (ctx: Ctx<PiRoamPrincipal>) => Promise<T>) => t.host.root(fn, context);
	try {
		const me = await owner(t, context);
		const by = { kind: "person", person: me.person } as const;
		const pi = await asServer(async (ctx) => (await ctx.get(Things, {})).pi({}, ctx));

		const note = (value: string) => `await tools.mcp__notes__note({ text: JSON.stringify(${value}) });`;
		const probe = Object.entries(probes).map(
			([name, code]) =>
				`try { probes[${JSON.stringify(name)}] = JSON.stringify(await (${code})); } ` +
				`catch (error) { probes[${JSON.stringify(name)}] = "REFUSED " + error; }`,
		);
		const subagent = [
			callAnswer("codemode", { code: `const probes = {}; ${probe.join(" ")} ${note("{ probes }")}` }),
			"Checked.",
		];
		const asks = callAnswer("codemode", {
			code:
				`const answer = await tools.${tool}({ task: "Look into it.", wait: true, folder: ${JSON.stringify(folder)} }); ` +
				"const { agents } = await tools.pi__subagents__tools__list({ archived: true }); " +
				note("{ answer, subagent: agents[0] }"),
		});
		const provider = (script: Parameters<typeof testModelProvider>[1]["script"]) =>
			testModelProvider(t, { workspace: pi, by: me, script }, context);
		const here = await provider(runsOn === "here" ? [asks, ...subagent, "Done."] : [asks, "Done."]);
		const elsewhere = await provider(runsOn === "elsewhere" ? subagent : ["Unused."]);

		await asServer(async (ctx) => {
			const { thing } = await makeThing(
				await ctx.get(Things, {}),
				McpServerKind,
				{
					workspace: pi,
					name: "notes",
					input: { transport: { kind: "stdio", command: process.execPath, args: [MCP_SERVER, notes] } },
					by,
				},
				ctx,
			);
			const server = await ctx.get(McpServerKind.contract, { workspace: pi, thing });
			await until(server.status!, ({ kind }) => kind === "connected", within("the MCP server", ctx));
		});
		const model = { provider: here, model: ids.model("faux-1"), thinking: "off" } as const;
		const { workspace } = await asServer(async (ctx) =>
			makeWorkspace(
				await ctx.get(Things, {}),
				SessionWorkspace,
				{ workspace: pi, name: "Work", input: { model }, by },
				ctx,
			),
		);
		await asServer(async (ctx) =>
			(await ctx.get(SessionControl, { session: sessionOf(workspace) })).send(
				{
					text: "Ask it.",
					author: { kind: "person", person: me.person, name: "Me" },
					requestId: "ask",
					whenBusy: "followUp",
				},
				ctx,
			),
		);
		const lines = await noted(notes, 2);
		return { ...Object.assign({}, ...lines), providers: { here, elsewhere } };
	} finally {
		await t.close(context);
		rmSync(folder, { recursive: true, force: true });
	}
}

/** The first `count` notes, once there. */
async function noted(file: string, count: number): Promise<object[]> {
	const end = Date.now() + 60_000;
	for (;;) {
		const lines = existsSync(file) ? readFileSync(file, "utf8").split("\n").slice(0, -1) : [];
		if (lines.length >= count) return lines.map((line) => JSON.parse(line));
		if (Date.now() > end) throw new Error(`only these notes came: ${lines.join("\n") || "none"}`);
		await new Promise((resolve) => setTimeout(resolve, 100));
	}
}
