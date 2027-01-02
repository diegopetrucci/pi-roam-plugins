// A real session on a fake Claude, for the tests: its worker, its harness and its prompt caching are Pi Roam's own.
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import {
	type Ctx,
	BACKGROUND_CONTEXT as context,
	idOf,
	type PiRoamPrincipal,
	Request,
	RequestInbox,
	sessionOf,
	until,
} from "@earendil-works/pi-roam/v1";
import type { ModelId } from "@earendil-works/pi-roam/v1/providers";
import { makeThing, makeWorkspace, OneThing, Things } from "@earendil-works/pi-roam/v1/server";
import { AgentConversation, SessionControl, SessionSpend, SessionWorkspace } from "@earendil-works/pi-roam/v1/sessions";
import { owner, ROOT_CONVERSATION, testServer } from "@earendil-works/pi-roam/v1/testing";
import { FakeClaude } from "../../../test/fake-claude/contract.ts";
import { type Settings, SettingsKind } from "../contract.ts";
import { type Answer, type Body, claudeApi } from "./claude-api.ts";

const ROOT = fileURLToPath(new URL("../", import.meta.url));
const FAKE = fileURLToPath(new URL("../../../test/fake-claude", import.meta.url));

export type Options = {
	readonly answer: (body: Body, requests: readonly Body[]) => Answer;
	readonly settings?: Partial<Settings>;
	readonly model?: "minute" | "half-minute" | "unknown";
	/** Whether Pi keeps the cache warm. */
	readonly warm?: boolean;
	/** More plugins, by their folders. */
	readonly plugins?: readonly string[];
};

export async function realSession({ answer, settings, model = "minute", plugins = [], warm = false }: Options) {
	const api = await claudeApi(answer);
	// A server left listening keeps the test's process alive for ever.
	const t = await testServer({ plugins: [ROOT, FAKE, ...plugins] }, context).catch(async (error: unknown) => {
		await api.close();
		throw error;
	});
	const asServer = <T>(fn: (ctx: Ctx<PiRoamPrincipal>) => Promise<T>) => t.host.root(fn, context);
	const me = await owner(t, context);
	const by = { kind: "person", person: me.person } as const;
	const pi = await asServer(async (ctx) => (await ctx.get(Things, {})).pi({}, ctx));
	const { thing: provider } = await asServer(async (ctx) =>
		makeThing(
			await ctx.get(Things, {}),
			FakeClaude,
			{ workspace: pi, name: "Claude", input: { url: api.url }, by },
			ctx,
		),
	);
	if (warm)
		await asServer(async (ctx) =>
			(await ctx.get(FakeClaude.contract, { workspace: pi, thing: provider })).setPromptCache!({ warm }, ctx),
		);
	const { workspace } = await asServer(async (ctx) =>
		makeWorkspace(
			await ctx.get(Things, {}),
			SessionWorkspace,
			{
				workspace: pi,
				name: "Work",
				input: { model: { provider, model: model as ModelId, thinking: "off" } },
				by,
			},
			ctx,
		),
	);
	const session = sessionOf(workspace);
	const settingsOf = async (ctx: Ctx<PiRoamPrincipal>) => {
		const { thing } = await ctx.get(OneThing, { kind: SettingsKind.name });
		const made = await until(thing, (now) => now !== null, ctx);
		return ctx.get(SettingsKind.contract, {
			workspace: pi,
			thing: idOf(SettingsKind, { kind: SettingsKind.name, thing: made })!,
		});
	};
	const withSettings = <T>(
		fn: (kind: Awaited<ReturnType<typeof settingsOf>>, ctx: Ctx<PiRoamPrincipal>) => Promise<T>,
	) => asServer(async (ctx) => fn(await settingsOf(ctx), ctx));
	if (settings !== undefined) await withSettings((kind, ctx) => kind.change!(settings, ctx));
	let sent = 0;
	return {
		api,
		server: t,
		me,
		pi,
		session,
		asServer,
		provider,
		withSettings,
		/** Sends `text` as a person; it doesn't wait for the answer. */
		send: (text: string) =>
			asServer(async (ctx) =>
				(await ctx.get(SessionControl, { session })).send(
					{
						text,
						author: { kind: "person", person: me.person, name: "Diego" },
						requestId: `send-${++sent}`,
						whenBusy: "followUp",
					},
					ctx,
				),
			),
		/** Compacts as a person's `/compact` does. */
		compact: () =>
			asServer(async (ctx) =>
				(await ctx.get(AgentConversation, { session, conversation: ROOT_CONVERSATION })).compact!({}, ctx),
			),
		/** Answers the agent's open question as the person. */
		reply: (text: string) =>
			t.host.root(
				async (ctx) => {
					const { rows } = await (await ctx.get(RequestInbox, {})).page({ closed: false, limit: 1 }, ctx);
					await (await ctx.get(Request, { request: rows[0]!.request })).answer!({ answer: { text } }, ctx);
				},
				context,
				{ principal: me },
			),
		/** Starts the count anew, as a person does on the settings' page. */
		reset: () => withSettings((kind, ctx) => kind.reset!({}, ctx)),
		tally: () => withSettings(async (kind) => kind.tally!.value),
		/** What the main conversation spent on reading the cache, in dollars; `undefined` while nothing. */
		spend: () =>
			asServer(async (ctx) => {
				const { spend } = await ctx.get(SessionSpend, { session });
				const now = spend?.value;
				return (
					now?.conversations.find(({ conversation }) => conversation === now.main)?.costs.cacheRead || undefined
				);
			}),
		/** The main conversation's entries, oldest first. */
		entries: () =>
			asServer(async (ctx) => {
				const conversation = await ctx.get(AgentConversation, { session, conversation: ROOT_CONVERSATION });
				const { items } = await conversation.entries!({ order: "ascending", limit: 100 }, ctx);
				return items as { readonly kind: string; readonly data?: unknown }[];
			}),
		close: async () => {
			await t.close(context);
			await api.close();
		},
	};
}

export type RealSession = Awaited<ReturnType<typeof realSession>>;

/** Waits until `done` answers something. */
export async function eventually<T>(
	what: string,
	done: () => T | undefined | false | Promise<T | undefined | false>,
	ms = 30_000,
): Promise<T> {
	const end = Date.now() + ms;
	for (;;) {
		const value = await done();
		if (value !== undefined && value !== false) return value;
		if (Date.now() > end) assert.fail(`${what} didn't happen`);
		await new Promise((resolve) => setTimeout(resolve, 100));
	}
}
