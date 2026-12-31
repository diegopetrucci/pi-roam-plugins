// The agents' tools: `gn`'s commands. Not its `edit` and `rm`: an outdated entry is replaced by a new one that names it.
import { agentTool, arr, bool, described, int, invalid, obj, opt, str } from "@earendil-works/pi-roam/v1";
import type { Agent, ExecutionEnv, ToolExecutionApi } from "@earendil-works/pi-roam/v1/worker";
import { answered, type CodeModeTool, defineTool } from "@earendil-works/pi-roam/v1/worker/harness";
import { GnosisKind, type SWITCHES } from "./contract.ts";
import { gn, projectOf } from "./gn.ts";

export const toolName = (name: (typeof SWITCHES)[number]) => agentTool(GnosisKind.name, name);

const Output = obj({
	output: described(str(), "What `gn` printed."),
	truncated: described(bool(), "Whether there was more than fits here."),
});
const Limit = opt(described(int({ min: 1, max: 200 }), "How many at most; left out: 20."));

export const gnosisTools = (): CodeModeTool[] => [search(), show(), latest(), topics(), write()];

function search() {
	return defineTool({
		name: toolName("search"),
		description:
			"Finds entries by words, the best match first: one line each with id, date, topic and the matching part. Read " +
			"one whole with `show`.",
		parameters: obj({
			query: described(
				str({ min: 1, max: 1_000 }),
				"Words joined by uppercase OR, such as `auth OR token OR session`: words with only spaces between them must " +
					'all be there. Also `auth NOT token` and `"an exact phrase"`.',
			),
			limit: Limit,
		}),
		structuredOutputSchema: Output,
		replay: "safe",
		execute: async ({ query, limit }, api, context) =>
			read(
				["search", query, ...limited(limit)],
				"No entry matches. Words with only spaces between them must all be there: join them with OR.",
				api,
				context,
			),
	});
}

function show() {
	return defineTool({
		name: toolName("show"),
		description: "Reads an entry whole, or every entry of a topic.",
		parameters: obj({ entry: described(str({ min: 1, max: 200 }), "An entry's id, or a topic.") }),
		structuredOutputSchema: Output,
		replay: "safe",
		execute: async ({ entry }, api, context) => read(["show", entry], "Nothing.", api, context),
	});
}

function latest() {
	return defineTool({
		name: toolName("latest"),
		description: "Lists the newest entries, one line each.",
		parameters: obj({ limit: Limit }),
		structuredOutputSchema: Output,
		replay: "safe",
		execute: async ({ limit }, api, context) => read(["latest", ...limited(limit)], "No entries yet.", api, context),
	});
}

function topics() {
	return defineTool({
		name: toolName("topics"),
		description: "Lists the topics and how many entries each has. Use one of these for a new entry where one fits.",
		parameters: obj({}),
		structuredOutputSchema: Output,
		replay: "safe",
		execute: async (_args, api, context) => read(["topics"], "No entries yet.", api, context),
	});
}

function write() {
	return defineTool({
		name: toolName("write"),
		// A subagent has only a part of the story: it reports, and the main agent decides.
		scope: "main",
		description:
			"Records an entry and answers its id and the file it is in, which belongs in the commit of the work it is about. " +
			"Record what a later reader can't get from the code, the docs or the history: what a person decided, rejected or " +
			"explained, and what you learnt by trying. Leave out status, tasks, your own analysis of the code, what a comment " +
			"in the code can say where it matters, and secrets. Search first. If an entry is outdated, name it in `related` " +
			"and say what changed.",
		parameters: obj({
			topics: described(
				arr(str({ min: 1, max: 100 })),
				"One or more, at least 7 characters each: parts of the system, such as `billing-export`. `topics` lists those in use.",
			),
			text: described(
				str({ min: 1, max: 10_000 }),
				"What was decided and why, readable without this conversation. Start it with `Hard rule:` only when a person " +
					"said that it must not change or something outside forces it, with `Weak preference:` when they didn't mind much.",
			),
			related: opt(described(arr(str({ min: 1, max: 6 })), "The ids of entries it replaces or belongs to.")),
			start: opt(
				described(
					bool(),
					"`true` only when a person asked to start using gnosis in a project without a `.gnosis` folder: this makes it.",
				),
			),
		}),
		structuredOutputSchema: obj({ id: str(), file: str() }),
		execute: async ({ topics, text, related, start }, api, context) => {
			const env = folderOf(api);
			if (!mayWrite(await api.agent(context)))
				throw invalid("args", "`write` is switched off here, so entries can't be recorded either");
			const { root, hasEntries } = await projectOf(env, context);
			if (!hasEntries && start !== true)
				throw invalid(
					"args",
					`there is no .gnosis folder in ${root}: only a person decides to start one (\`start\`)`,
				);
			const { output } = await gn(
				env,
				["write", topics.join(","), text, ...(related?.length ? ["--related", related.join(",")] : [])],
				context,
			);
			const file = await env.joinPath([root, ".gnosis", "entries.jsonl"], context);
			return answered({ id: output.trim(), file: file.ok ? file.value : root });
		},
	});
}

/** Whether `agent` may write files at all: an entry is a line in one. */
export const mayWrite = ({ tools, callable }: Pick<Agent, "tools" | "callable">) =>
	[...tools, ...callable].some(({ name }) => name === "write");

const limited = (limit: number | undefined) => (limit === undefined ? [] : ["--limit", String(limit)]);

/** `nothing`: the answer when `gn` prints nothing. */
async function read(
	args: readonly string[],
	nothing: string,
	api: ToolExecutionApi,
	context: Parameters<CodeModeTool["execute"]>[2],
) {
	const env = folderOf(api);
	const { root, hasEntries } = await projectOf(env, context);
	if (!hasEntries) return answered({ output: `No entries: there is no .gnosis folder in ${root}.`, truncated: false });
	const { output, truncated } = await gn(env, args, context);
	return answered({ output: output.trimEnd() || nothing, truncated });
}

function folderOf({ env }: ToolExecutionApi): ExecutionEnv {
	if (env === undefined) throw invalid("args", "this conversation works in no folder");
	return env;
}
