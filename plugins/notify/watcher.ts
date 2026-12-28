// Watches every session at work, and notifies when one's agent has finished or failed.
import {
	attention,
	type Context,
	contribute,
	type FacetHost,
	PI_WORKSPACE,
	type PiRoamPrincipal,
	reportError,
	SelectionList,
	type SelectionRow,
	type SelectionRowKey,
	sleep,
	untilAborted,
} from "@earendil-works/pi-roam/v1";
import { ServerRuntime, serveSelections, Things } from "@earendil-works/pi-roam/v1/server";
import type { SessionSummary } from "@earendil-works/pi-roam/v1/sessions";
import { SessionWorkspace } from "@earendil-works/pi-roam/v1/sessions";
import { deliver } from "./channels.ts";
import { notifyPlugin } from "./plugin.ts";
import { SettingsStore } from "./store.ts";

/** How long a session must stay idle first: work may go on just after a run ends, as when a subagent's report starts one. */
const SETTLE_MS = 1_000;

const WorkingSessions = notifyPlugin.selection("working", {
	kinds: [SessionWorkspace],
	depth: "everything",
	where: attention("working"),
	sort: [],
});

/** What to say of a session that stopped working; nothing for one a person stopped. */
function bodyOf({ run, reason }: SessionSummary): string | undefined {
	if (run === "idle") return "Ready for input";
	if (run === "failed") return reason === undefined ? "Failed" : `Failed: ${reason}`;
	return undefined;
}

export function serveWatcher(host: FacetHost<PiRoamPrincipal>): void {
	serveSelections(host, [WorkingSessions]);
	contribute(host, notifyPlugin.id("watcher"), (self) => {
		const store = self.get(SettingsStore, {});
		const things = self.get(Things, {});
		const runtime = self.registry(ServerRuntime);

		const announce = async (session: SelectionRowKey, name: string, ctx: Context) => {
			// None: archived or removed.
			const facts = (await things.factsOf({ rows: [session] }, ctx))[0];
			if (facts === undefined || facts.attention === "working" || facts.summary === null) return;
			// The rows are sessions: the summary is theirs.
			const summary = facts.summary as SessionSummary;
			const body = bodyOf(summary);
			if (body === undefined) return;
			const note = { id: session, title: name, body, failed: summary.run === "failed" };
			for (const problem of await deliver(store.settings.value, note, runtime.value.cacheDir)) {
				reportError("notify: a notification wasn't sent", problem, ctx);
			}
		};

		self.onLive((live) =>
			runtime.value.host.root(async (ctx) => {
				const sessions = await ctx.get(SelectionList, {
					screen: notifyPlugin.id("watcher"),
					selection: WorkingSessions.name,
					workspace: PI_WORKSPACE,
				});
				let working = new Map<SelectionRowKey, string>();
				/** The sessions that just stopped working, each with its own wait: one that works again ends it. */
				const settling = new Map<SelectionRowKey, symbol>();
				const settle = async (session: SelectionRowKey, name: string) => {
					const wait = Symbol();
					settling.set(session, wait);
					await sleep(SETTLE_MS, ctx);
					if (settling.get(session) !== wait) return;
					settling.delete(session);
					await announce(session, name, ctx);
				};
				const unlessEnding = (what: string) => (error: unknown) => {
					if (ctx.abortSignal?.aborted !== true) reportError(what, error, ctx);
				};
				const follow = ({
					rows,
					moreAfter,
				}: {
					readonly rows: readonly SelectionRow[];
					readonly moreAfter: boolean;
				}) => {
					const before = working;
					working = new Map(rows.map(({ row, name }) => [row, name]));
					for (const session of working.keys()) settling.delete(session);
					// The list comes in pages, and a session on none of them would end unseen.
					if (moreAfter) sessions.more(ctx).catch(unlessEnding("notify: not every session is followed"));
					for (const [session, name] of before) {
						if (working.has(session)) continue;
						settle(session, name).catch(unlessEnding("notify: a session wasn't followed"));
					}
				};
				const watch = await sessions.list.watch(ctx);
				follow(watch.value);
				watch.start(async (call) => {
					if (call.kind === "value") follow(call.value);
				});
				try {
					await untilAborted(ctx);
				} finally {
					await watch.stop();
				}
			}, live),
		);
	});
}
