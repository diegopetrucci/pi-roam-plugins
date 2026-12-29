// A tool that gives a task to a subagent with a role of its own, waits for it and answers what it said. The subagent is
// one of Pi Roam's own, so people see it work and may open it.
import {
	type AnyKind,
	agentTool,
	type Context,
	described,
	type FacetSelf,
	obj,
	oneOf,
	opt,
	type Static,
	str,
} from "@earendil-works/pi-roam/v1";
import { ModelChoice } from "@earendil-works/pi-roam/v1/harness";
import { BUILT_IN_PROVIDERS } from "@earendil-works/pi-roam/v1/providers";
import { namespacesOf, type ToolExecutionApi } from "@earendil-works/pi-roam/v1/worker";
import {
	answered,
	type CodeModeTool,
	defineTool,
	switchedTools,
	switchesTools,
} from "@earendil-works/pi-roam/v1/worker/harness";

const SPAWN = "pi__subagents__tools__spawn";
const LIST_MODELS = "pi__providers__model_provider__models";
/** How many models are tried when a provider lists one that the account can't use. */
const MAX_MODELS = 3;

const Thinking = oneOf("off", "minimal", "low", "medium", "high", "xhigh", "max");
type Thinking = Static<typeof Thinking>;

export type AvailableModel = {
	/** The model provider thing's id. */
	readonly provider: string;
	/** pi-ai's id of the provider (`anthropic`), or its name when pi-ai has none of that name. */
	readonly providerType: string;
	readonly model: string;
	readonly name: string;
	readonly reasoning: boolean;
	readonly contextWindow: number;
};

/** The asking agent's model. */
export type CurrentModel = Pick<AvailableModel, "provider" | "model">;

/** The models to try, the best first. */
export type PickModels = (models: readonly AvailableModel[], current: CurrentModel | undefined) => AvailableModel[];

export type Role = {
	/** What people call it: "Oracle". */
	readonly title: string;
	/** The start of its subagents' names. */
	readonly name: string;
	/** The tool that starts it, the last part of its name: `ask`. */
	readonly verb: string;
	/** For the asking agent: what it does and when to use it. */
	readonly description: string;
	/** What the subagent is told before the task. */
	readonly prompt: string;
	/** Pi Roam's own tools it gets, beside code mode and every connected MCP server. */
	readonly tools: readonly string[];
	/** More tools for it, in this plugin's namespace. */
	readonly ownTools?: (namespace: string) => readonly CodeModeTool[];
	/** The models it may run on and how hard they think; left out: the asking agent's model as it is. */
	readonly models?: { readonly pick: PickModels; readonly thinking: (model: AvailableModel) => Thinking };
};

export function serveSubagent(self: FacetSelf, Kind: AnyKind, switches: readonly string[], role: Role): void {
	const namespace = agentTool(Kind.name, role.verb).slice(0, -`__${role.verb}`.length);
	const ownTools = role.ownTools?.(namespace) ?? [];
	switchedTools(self, Kind, [startTool(namespace, role, ownTools.length > 0), ...ownTools]);
	switchesTools(self, Kind, {
		description: role.description,
		instructions: `Call \`${role.verb}\`.${ownTools.length > 0 ? " The other tools are for the subagent it starts." : ""}`,
		names: switches,
		seed: role.title,
		scope: "main",
	});
}

type Attempt = { readonly label: string; readonly model?: ModelChoice };

function startTool(namespace: string, role: Role, hasOwnTools: boolean) {
	return defineTool({
		name: `${namespace}__${role.verb}`,
		scope: "main",
		description: `${role.description} Starts a subagent, waits for it (often minutes) and answers \`{ answer, model }\`.`,
		parameters: obj({
			task: described(str({ min: 1 }), "Everything it needs to know: it sees none of this conversation."),
			folder: opt(
				described(
					str({ min: 1 }),
					"The full path of the folder it works in, such as another checkout; left out: yours.",
				),
			),
			model: opt(described(ModelChoice, `Only when a person asked for one: ids from ${LIST_MODELS}.`)),
		}),
		structuredOutputSchema: obj({ answer: str(), model: str() }),
		execute: async ({ task, folder, model }, api, context) => {
			const attempts: readonly Attempt[] =
				model !== undefined
					? [{ label: model.model, model }]
					: role.models === undefined
						? [{ label: (await api.agent(context)).model?.modelId ?? "" }]
						: await picked(role.models, api, context);
			const failures: string[] = [];
			for (const { label, model } of attempts) {
				const said = await spawn(
					{
						name: `${role.name}-${api.taskId}${failures.length === 0 ? "" : `-${failures.length + 1}`}`,
						task: `${role.prompt}\n\n${ENDING}\n\n# Your task\n\n${task}`,
						...(model === undefined ? {} : { model }),
						...(folder === undefined ? {} : { location: { folder } }),
						tools: [...role.tools, "codemode", ...(hasOwnTools ? [namespace] : []), ...mcpNamespaces(api)],
						once: true,
					},
					api,
					context,
				);
				if ("text" in said) return answered({ answer: said.text, model: label });
				failures.push(`${label}: ${said.error}`);
				if (!isUnavailable(said.error)) break;
			}
			throw new Error(`${role.title} did not answer. ${failures.join(" ") || "No model is available."}`);
		},
	});
}

const ENDING =
	"Scripts (`codemode`) have the tools of every connected MCP server (`mcp__…`). They run without anyone confirming " +
	"them. Your last message is your whole answer: nobody can reply to a question.";

/** The connected MCP servers' namespaces. Not `pi__mcp__server`, whose tools add and change servers. */
function mcpNamespaces(api: ToolExecutionApi): string[] {
	const names = [...namespacesOf(api.registry.installed()).values()].map((each) => each.name);
	return [...new Set(names)].filter((each) => each.startsWith("mcp__"));
}

async function picked(
	{ pick, thinking }: NonNullable<Role["models"]>,
	api: ToolExecutionApi,
	context: Context,
): Promise<Attempt[]> {
	const listed = await api.executeTool(LIST_MODELS, {}, context);
	if (listed.isError) throw new Error(`The models can't be listed: ${problem(listed)}`);
	const { model } = await api.agent(context);
	// Cast: the tool's declared answer, which the caller can't see.
	const models = (listed.structuredOutput as unknown as ProviderRow[]).flatMap((row) =>
		row.models.map((each) => ({ ...each, provider: row.provider, providerType: typeOf(row.providerName) })),
	);
	return pick(models, model && { provider: model.provider, model: model.modelId })
		.slice(0, MAX_MODELS)
		.map((each) => ({
			label: `${each.providerType}/${each.model}`,
			// Cast: ids as the tool listed them.
			model: { provider: each.provider, model: each.model, thinking: thinking(each) } as ModelChoice,
		}));
}

type ProviderRow = {
	readonly provider: string;
	readonly providerName: string;
	readonly models: readonly Omit<AvailableModel, "provider" | "providerType">[];
};

const typeOf = (providerName: string) =>
	BUILT_IN_PROVIDERS.find(({ name }) => name === providerName)?.providerType ?? providerName;

type Said = { readonly text: string } | { readonly error: string };

async function spawn(
	args: Parameters<ToolExecutionApi["executeTool"]>[1],
	api: ToolExecutionApi,
	context: Context,
): Promise<Said> {
	const result = await api.executeTool(SPAWN, args, context);
	if (result.isError) return { error: problem(result) };
	// Cast: what spawn answers with `once` and no `schema`.
	return result.structuredOutput as Said;
}

const problem = ({ diagnostics }: { readonly diagnostics: readonly { readonly message: string }[] }) =>
	diagnostics.map(({ message }) => message).join(" ") || "no reason given";

/** Whether `error` says that the account can't use the model, so that another one may work. */
const isUnavailable = (error: string) =>
	/\b(40[34]|not[_ ]found|no such model|unknown model|does not exist|(is not|isn't|not) available|(unsupported|invalid) model|forbidden|access[ _-]denied|permission[ _-]denied|not entitled|do(es)? not have access)\b/i.test(
		error,
	);
