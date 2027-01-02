// A tool that gives a task to a subagent with a role of its own and answers at once: the subagent's report comes later,
// as a message to whoever asked (consultation.ts carries it). The subagent is one of Pi Roam's own, so people see it
// work, may open it, write to it and stop it.
import {
	type AnyKind,
	agentTool,
	bool,
	type Context,
	contribute,
	described,
	type FacetHost,
	type FacetSelf,
	lit,
	obj,
	oneOf,
	opt,
	type PiRoamPrincipal,
	type Static,
	str,
	union,
} from "@earendil-works/pi-roam/v1";
import { type ConversationKey, conversationKey, type Location, ModelChoice } from "@earendil-works/pi-roam/v1/harness";
import { BUILT_IN_PROVIDERS } from "@earendil-works/pi-roam/v1/providers";
import {
	type ConversationId,
	chord,
	defineExtension,
	namespacesOf,
	section,
	type TaskId,
	type ToolExecutionApi,
} from "@earendil-works/pi-roam/v1/worker";
import {
	answered,
	type CodeModeTool,
	defineTool,
	HarnessPlugins,
	type KnownSettings,
	SessionHarness,
	SessionSettings,
	switchedTools,
	switchesTools,
} from "@earendil-works/pi-roam/v1/worker/harness";
import { placeOf } from "@earendil-works/pi-roam/v1/worker/sessions";
import {
	type Attempt,
	admitted,
	type ConsultationTasks,
	consultationName,
	consultationTasks,
	isAdviser,
	isUnderWay,
	known,
	type Sources,
} from "./consultation.ts";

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
	/** The plugin's name: "oracle". */
	readonly plugin: string;
	/** The tool that starts it, the last part of its name: `ask`. */
	readonly verb: string;
	/**
	 * For the asking agent: when to use it, then what it does. In code mode it sees only this line until it looks the tool
	 * up, and with thirty plugins about 90 characters of it: they share 4,096.
	 */
	readonly description: string;
	/** More on when to use it, and what to put in the task. */
	readonly when: string;
	/** What the subagent is told of its role: a part of its system prompt, so that its conversation opens with the task. */
	readonly prompt: string;
	/** How long it may work on one task. */
	readonly minutes: number;
	/** Set when it changes files: never two of them at once in one folder. */
	readonly writes?: true;
	/** Pi Roam's own tools it gets, beside code mode and every connected MCP server. */
	readonly tools: readonly string[];
	/** More tools for it, in this plugin's namespace. */
	readonly ownTools?: (namespace: string) => readonly CodeModeTool[];
	/** The models it may run on and how hard they think; left out: the asking agent's model as it is. */
	readonly models?: { readonly pick: PickModels; readonly thinking: (model: AvailableModel) => Thinking };
};

export function serveSubagent(
	host: FacetHost<PiRoamPrincipal>,
	self: FacetSelf,
	Kind: AnyKind,
	switches: readonly string[],
	role: Role,
): void {
	const namespace = agentTool(Kind.name, role.verb).slice(0, -`__${role.verb}`.length);
	const ownTools = role.ownTools?.(namespace) ?? [];
	const sources: { -readonly [K in keyof Sources]?: Sources[K] } = {};
	const tasks = consultationTasks(role.plugin, sources as Sources);
	contribute(host, consultationName(role.plugin), (part) => {
		sources.settings = part.registry(SessionSettings);
		sources.harness = part.registry(SessionHarness);
		part.contribute(HarnessPlugins, [
			defineExtension({
				name: consultationName(role.plugin),
				tasks: [tasks.Consultation, tasks.Clock],
				sections: [roleSection(role, sources as Sources)],
			}),
		]);
	});
	switchedTools(self, Kind, [startTool(namespace, role, ownTools.length > 0, sources as Sources, tasks), ...ownTools]);
	switchesTools(self, Kind, {
		description: role.description,
		instructions: `Call \`${role.verb}\`: its report reaches you later as a message.${ownTools.length > 0 ? " The other tools are for the subagent it starts." : ""}`,
		names: switches,
		seed: role.title,
		scope: "main",
	});
}

/** The role in the system prompt of this plugin's own subagents, and of no other conversation. */
function roleSection(role: Role, { harness }: Sources) {
	/** Who owns a conversation never changes. */
	const known = new Map<ConversationId, boolean>();
	return section(`${role.plugin}-role`, async ({ conversationId: conversation }, context) => {
		let own = known.get(conversation);
		if (own === undefined) {
			own = await harness.value?.durable.commit(async (tx) => {
				const owner = (await tx.conversation(conversation))?.owner?.taskId;
				return owner !== undefined && (await tx.task(owner))?.kind === consultationName(role.plugin);
			}, context);
			if (own !== undefined) known.set(conversation, own);
		}
		return own === true ? `${role.prompt}\n\n${ENDING}` : undefined;
	});
}

/** What a call that doesn't wait is told to do next. */
const nextStep = (role: Role, thread: boolean) =>
	`Its report reaches you as a message, also when it fails. Go on with other work, or end your turn. Don't poll or sleep.${
		role.writes === true ? " Leave the files in its folder alone until then." : ""
	}${thread ? " If your own final answer depends on the report, say so in it: once the report is here, your next answer goes to the main agent too." : ""}`;

function startTool(
	namespace: string,
	role: Role,
	hasOwnTools: boolean,
	sources: Sources,
	{ Consultation }: ConsultationTasks,
) {
	return defineTool({
		name: `${namespace}__${role.verb}`,
		description:
			`${role.description} ${role.when} Works in the background, often for minutes: the call answers at once with ` +
			"`{ started, name, model }`, and the report reaches you later as a message, in this turn or as the start of a " +
			"new one. Start it, go on with other work or end your turn, and never poll or sleep for it. Several may run at " +
			"once. `wait: true` holds you and everyone who writes to you until it answers `{ answer, model }`: only for a " +
			"script that can't go on without it. A subagent, such as a thread of a project, doesn't need it either: the " +
			"report reaches it after its turn too, and what it then answers reaches the main agent.",
		parameters: obj({
			task: described(str({ min: 1 }), "Everything it needs to know: it sees none of this conversation."),
			title: opt(
				described(str({ min: 1, max: 80 }), 'What it is about, for people, in a few words: "Is the lock needed?"'),
			),
			folder: opt(
				described(
					str({ min: 1 }),
					"The full path of the folder it works in, such as another checkout; left out: yours.",
				),
			),
			model: opt(described(ModelChoice, `Only when a person asked for one: ids from ${LIST_MODELS}.`)),
			wait: opt(described(bool(), "Answer with its answer; left out: at once, and its report comes as a message")),
		}),
		structuredOutputSchema: union([
			obj({ started: lit(true), name: str(), model: str(), next: str() }),
			obj({ answer: str(), model: str() }),
		]),
		execute: async ({ task, title, folder, model, wait }, api, context) => {
			if (!api.registry.tools().some(({ tool }) => tool.name === SPAWN))
				throw new Error(`Subagents are switched off here, and the ${role.title} is one.`);
			await api.commit(async (tx) => {
				if (await isAdviser(tx, api.conversationId)) throw new Error("An adviser can't start another one.");
			}, context);
			const settings = await known(sources, context);
			const open = sources.harness.value!;
			const asking = conversationKey(api.conversationId);
			const attempts: readonly Attempt[] =
				model !== undefined
					? [{ label: model.model, model }]
					: role.models === undefined
						? [await itsOwn(settings, api, context)]
						: await picked(role.models, api, context);
			if (attempts.length === 0) throw new Error("No model is available.");
			const mine = (await open.location(asking, context)) ?? null;
			const asked =
				folder === undefined
					? mine
					: ((await chord((ctx) => placeOf(open.objects!.here, { folder }, mine, ctx), context))
							.location as Location);
			const location = role.writes === true && asked !== null ? await real(asked, api, context) : asked;
			const about = title ?? firstWords(task);
			const { consultation, adviser } = await api.commit(async (tx) => {
				const wanted = { title: role.title, task, writes: role.writes === true, location };
				const round = await admitted(tx, role.plugin, api.conversationId, wanted, await known(sources, context));
				const consultation = await tx.createTask(
					Consultation,
					{
						...wanted,
						name: `${role.title}: ${about}`,
						about,
						attempts,
						tools: [...role.tools, "codemode", ...(hasOwnTools ? [namespace] : []), ...mcpNamespaces(api)],
						minutes: role.minutes,
						wait: wait === true,
						call: api.taskId,
						round,
					},
					{ ownership: { kind: "conversation" }, conversationId: api.conversationId, background: true },
				);
				const { id } = await tx.createConversation({ ownership: { kind: "task", taskId: consultation } });
				return { consultation, adviser: conversationKey(id) };
			}, context);
			const name = await started(consultation, adviser, sources, api, context);
			if (wait !== true && name !== undefined)
				return answered({
					started: true as const,
					name,
					model: attempts[0]!.label,
					next: nextStep(role, settings.conversations.get(asking)?.name !== undefined),
				});
			const { outcome } = (await api.waitForTask(consultation, context)).state;
			const ending = outcome.status === "completed" ? outcome.result : null;
			if (ending?.state === "answered") return answered({ answer: ending.text, model: ending.label });
			const by = ending?.label ? ` (${ending.label})` : "";
			throw new Error(`The ${role.title}${by} gave no answer. ${ending?.text ?? "It was ended."}`);
		},
	});
}

/**
 * `location` with links followed, before it is compared with where others write: Pi Roam follows them only when it
 * registers the subagent, and one folder under two names would get two writers.
 */
async function real(location: Location, { env }: ToolExecutionApi, context: Context): Promise<Location> {
	const found = await env?.canonicalPath(location.folder, context);
	if (found?.ok !== true)
		throw new Error(`The folder ${location.folder} can't be read${found ? `: ${found.error.message}` : ""}.`);
	// Cast: a full path, as the machine itself says it.
	return { ...location, folder: found.value as Location["folder"] };
}

/**
 * The name the session lists `adviser` by, once it has its task, so that a stop right after the call finds it at work;
 * nothing when it couldn't be started.
 */
async function started(
	consultation: TaskId,
	adviser: ConversationKey,
	sources: Sources,
	api: ToolExecutionApi,
	context: Context,
): Promise<string | undefined> {
	while (!(await api.commit((tx) => isUnderWay(tx, consultation), context))) {
		context.abortSignal?.throwIfAborted();
		await new Promise((resolve) => setTimeout(resolve, 50));
	}
	return (await known(sources, context)).conversations.get(adviser)?.name;
}

/** The first words of a task, where the asking agent gave no title. */
function firstWords(task: string): string {
	const line = task
		.trim()
		.split("\n", 1)[0]!
		.replace(/^#+\s*/, "");
	return line.length <= 60 ? line : `${line.slice(0, 60).replace(/\s+\S*$/, "")}…`;
}

/** The asking agent's own model, as it is now. */
async function itsOwn(settings: KnownSettings, api: ToolExecutionApi, context: Context): Promise<Attempt> {
	const own = settings.conversations.get(conversationKey(api.conversationId))?.model;
	const label = (await api.agent(context)).model?.modelId ?? "";
	// None of its own: the main agent's, which a new subagent gets anyway.
	return own === undefined || own === null ? { label } : { label, model: own };
}

const ENDING = `Scripts (\`codemode\`) have the tools of every connected MCP server (\`mcp__…\`). They run without anyone confirming them.

Your last message is your whole answer: nobody can reply to a question. Do the task yourself and message no other agent. This role comes first: where another part of this prompt speaks to the threads of a project (notes, worktrees, branches, pull requests), it isn't for you.`;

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

const problem = ({ diagnostics }: { readonly diagnostics: readonly { readonly message: string }[] }) =>
	diagnostics.map(({ message }) => message).join(" ") || "no reason given";
