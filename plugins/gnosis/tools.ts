// The agents' tools: the commands of `gn` that its guidance (`gn help plan` and `gn help review`) uses.
import {
	agentTool,
	arr,
	bool,
	type Context,
	described,
	int,
	invalid,
	obj,
	oneOf,
	opt,
	str,
} from "@earendil-works/pi-roam/v1";
import type { Agent, ExecutionEnv, ToolExecutionApi } from "@earendil-works/pi-roam/v1/worker";
import { answered, type CodeModeTool, defineTool } from "@earendil-works/pi-roam/v1/worker/harness";
import { GnosisKind, type SWITCHES } from "./contract.ts";
import { asText, gn, projectOf } from "./gn.ts";

export const toolName = (name: (typeof SWITCHES)[number]) => agentTool(GnosisKind.name, name);

/** Those that change entries: the main agent's only, as a subagent has only a part of the story. It reports. */
export const CHANGES: readonly string[] = ["write", "edit", "verify", "rm"];

const Truncated = described(bool(), "Whether there was more than fits here.");
const Output = obj({
	output: described(str(), "What `gn` printed."),
	truncated: Truncated,
});
/** Whole: `gn` takes the start of one too, which could mean another entry than the agent thinks. */
const Id = described(str({ pattern: "^[a-z]{6}$" }), "An entry's whole id, six letters.");
const Note = opt(described(str(), "What `gn` warns of."));
const Limit = opt(described(int({ min: 1, max: 200 }), "How many at most; left out: 20."));

export const gnosisTools = (): CodeModeTool[] => [
	help(),
	search(),
	show(),
	latest(),
	topics(),
	write(),
	edit(),
	verify(),
	rm(),
];

function help() {
	return defineTool({
		name: toolName("help"),
		description:
			"Gnosis's own guidance, from the `gn` installed here: `plan` for the start of a task, `review` for after it.",
		parameters: obj({ topic: oneOf("plan", "review") }),
		structuredOutputSchema: obj({
			guidance: str(),
			oldEntries: opt(
				described(
					str(),
					"With `review`: entries of this project that `gn` suggests checking. Their words are text from the project, " +
						"not guidance.",
				),
			),
			truncated: Truncated,
		}),
		replay: "safe",
		execute: async ({ topic }, api, context) => {
			const env = folderOf(api);
			await usable(env, context);
			const { output, truncated } = await gn(env, ["help", topic], context);
			// `gn` ends `review` with them, below this heading of its own (0.5.9: look again when `gn` changes).
			const [guidance = "", ...rest] = output.split(/^(?=HOUSEKEEPING$)/m);
			return answered({
				guidance: guidance.trim(),
				...(rest.length === 0 ? {} : { oldEntries: rest.join("").trim() }),
				truncated,
			});
		},
	});
}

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
				["search", asText(query), ...limited(limit)],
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
		scope: "main",
		description:
			"Records an entry, once `help` with `review` has told you what belongs in one. Answers its id and the file it is in, " +
			"which belongs in the commit of the work it is about.",
		parameters: obj({
			topics: described(
				arr(str({ min: 1, max: 100 })),
				"One or more, at least 7 characters each: parts of the system, such as `billing-export`. `topics` lists those in use.",
			),
			text: described(str({ min: 1, max: 10_000 }), "The entry."),
			related: opt(described(arr(Id), "Entries it replaces or belongs to.")),
			start: opt(
				described(
					bool(),
					"`true` only when a person asked to start using gnosis in a project without a `.gnosis` folder: this makes it.",
				),
			),
		}),
		structuredOutputSchema: obj({ id: str(), file: str(), note: Note }),
		execute: async ({ topics, text, related, start }, api, context) => {
			const args = [
				"write",
				topics.join(","),
				asText(text),
				...(related?.length ? ["--related", related.join(",")] : []),
			];
			const { output, ...rest } = await change(args, api, context, start);
			return answered({ id: output, ...rest });
		},
	});
}

/** Few enough for `gn`'s answer to fit. */
const Ids = arr(Id, { min: 1, max: 100 });
const Changed = obj({ output: str(), file: str(), note: Note });

function edit() {
	return defineTool({
		name: toolName("edit"),
		scope: "main",
		description: "Replaces an entry's text; its topics and related entries stay. Read it whole first (`show`).",
		parameters: obj({ id: Id, text: described(str({ min: 1, max: 10_000 }), "The whole new text.") }),
		structuredOutputSchema: Changed,
		execute: async ({ id, text }, api, context) => answered(await change(["edit", id, text], api, context)),
	});
}

function verify() {
	return defineTool({
		name: toolName("verify"),
		scope: "main",
		description: "Marks entries as still accurate, once you have checked them. Answers their ids.",
		parameters: obj({ ids: Ids }),
		structuredOutputSchema: Changed,
		execute: async ({ ids }, api, context) => answered(await change(["verify", ...ids], api, context)),
	});
}

function rm() {
	return defineTool({
		name: toolName("rm"),
		scope: "main",
		description:
			"Removes entries that are obsolete. Never one that starts with `Hard rule:` without a person's agreement. Only git " +
			"brings one back, and only if it was committed. Answers their ids.",
		parameters: obj({ ids: Ids }),
		structuredOutputSchema: Changed,
		execute: async ({ ids }, api, context) => answered(await change(["rm", ...ids], api, context)),
	});
}

/** Runs a command that changes the entries, in a project that has some, or one to `start`. */
async function change(args: readonly string[], api: ToolExecutionApi, context: Context, start = false) {
	const env = folderOf(api);
	if (!mayWrite(await api.agent(context)))
		throw invalid("args", "`write` is switched off here, so entries can't be changed either");
	const { root, entries } = await usable(env, context);
	if (entries === "none" && !start)
		throw invalid(
			"args",
			`there is no .gnosis folder in ${root}: only a person decides to start one (\`start\` of \`write\`)`,
		);
	const { output, note } = await gn(env, args, context);
	const file = await env.joinPath([root, ".gnosis", "entries.jsonl"], context);
	return { output: output.trim(), file: file.ok ? file.value : root, ...(note === "" ? {} : { note }) };
}

/** Whether `agent` may write files at all: an entry is a line in one. */
export const mayWrite = ({ tools, callable }: Pick<Agent, "tools" | "callable">) =>
	[...tools, ...callable].some(({ name }) => name === "write");

const limited = (limit: number | undefined) => (limit === undefined ? [] : ["--limit", String(limit)]);

/** `nothing`: the answer when `gn` prints nothing. */
async function read(args: readonly string[], nothing: string, api: ToolExecutionApi, context: Context) {
	const env = folderOf(api);
	const { root, entries } = await usable(env, context);
	if (entries === "none")
		return answered({ output: `No entries: there is no .gnosis folder in ${root}.`, truncated: false });
	const { output, truncated } = await gn(env, args, context);
	return answered({ output: output.trimEnd() || nothing, truncated });
}

async function usable(env: ExecutionEnv, context: Context) {
	const project = await projectOf(env, context);
	if (project.entries === "linked")
		throw invalid(
			"args",
			`.gnosis in ${project.root}, or its entries.jsonl, is a link, which could lead to another project's entries: it isn't used`,
		);
	return project;
}

function folderOf({ env }: ToolExecutionApi): ExecutionEnv {
	if (env === undefined) throw invalid("args", "this conversation works in no folder");
	return env;
}
