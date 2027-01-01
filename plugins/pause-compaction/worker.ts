// The cache-aware compaction on a session's worker (`cache-aware-compaction.ts`): Durable hooks in every conversation,
// doing nothing while the settings nearest to the session are off. An armed countdown keeps the worker alive; a harness closing or
// replaced forgets what it tracked.

import {
	BACKGROUND_CONTEXT,
	contribute,
	defineFacet,
	type Reference,
	reportError,
	withTicks,
} from "@earendil-works/pi-roam/v1";
import type { ModelProvider } from "@earendil-works/pi-roam/v1/providers";
import { hook, ToolTask, WorkerBusy } from "@earendil-works/pi-roam/v1/worker";
import {
	HarnessPlugins,
	type HeldThing,
	HeldThings,
	SessionHarness,
	SessionSettings,
	thingHarness,
} from "@earendil-works/pi-roam/v1/worker/harness";
import { atRest } from "./at-rest.ts";
import { CacheAwareCompaction } from "./cache-aware-compaction.ts";
import { SettingsKind } from "./contract.ts";
import { pausePlugin } from "./plugin.ts";
import { type Counting, compacted, countedAt, type Period, wentOn } from "./results.ts";

/** The extension of the plugin this one is a fork of: with both installed, this one does nothing. */
const ORIGINAL = "mitsuhiko.compaction.cache-aware";
const SEARCH = "pi__context__tools__search";

export default defineFacet((host) => {
	contribute(host, pausePlugin.id("worker"), (object) => {
		const harness = object.registry(SessionHarness);
		const installed = object.registry(HarnessPlugins);
		const held = object.registry(HeldThings);
		const settings = object.registry(SessionSettings);
		const armed = object.writable(0);
		object.contribute(WorkerBusy, armed);
		/** The settings in effect, while they are on. */
		let nearest: HeldThing<typeof SettingsKind> | undefined;
		const inEffect = () => (nearest === undefined ? undefined : withTicks(nearest.ref, "use"));
		const open = () => (harness.value?.closing === false ? harness.value.durable : undefined);
		const period = (): Period | undefined => {
			const now = inEffect()?.tally.value;
			return nearest && now && { thing: nearest.thing, period: now.period };
		};
		const count = async (counting: Counting | undefined) => {
			// Other settings apply by now: their tally doesn't count what it knows nothing of.
			if (counting === undefined || counting.at.thing !== nearest?.thing) return;
			await inEffect()?.count({ ...counting.counted, period: counting.at.period }, BACKGROUND_CONTEXT);
		};
		const counting = (work: Promise<Counting | undefined>) => {
			work.then(count).catch((error: unknown) => {
				// A harness closing refuses its reads: no failure.
				if (open() !== undefined) reportError("pause-compaction: counting", error, BACKGROUND_CONTEXT);
			});
		};
		const compaction = new CacheAwareCompaction({
			harness: open,
			busy: (delta) => armed.set(armed.value + delta),
			tokens: () => {
				const now = installed.value.has(ORIGINAL) ? undefined : inEffect()?.settings.value;
				return now?.on ? now.tokens : undefined;
			},
			warming: (provider) => {
				for (const things of held.value?.things.values() ?? []) {
					const found = things.find(({ thing }) => thing === provider);
					// Cast: a model is named by its model provider's id.
					if (found)
						return (found.ref as unknown as Reference<typeof ModelProvider.contract>).promptCache.value.warm;
				}
				return true;
			},
			atRest: (durable, conversation, own, context) => atRest(durable, conversation, settings.value, own, context),
			period,
			count: (at, counted) => counting(Promise.resolve({ at, counted })),
			compacted: (result) => compacted(result, BACKGROUND_CONTEXT),
			answered: (durable, conversation, model, message) =>
				counting(wentOn(durable, conversation, model, message, BACKGROUND_CONTEXT)),
		});
		object.open(
			async () => compaction,
			() => compaction.close(),
		);
		object.on(harness, () => compaction.reconcile());
		const searches = hook(ToolTask, {
			afterTool: (call, _result, api) => {
				const durable = open();
				if (call.name !== SEARCH || durable === undefined) return undefined;
				counting(
					countedAt(durable, api.conversationId, BACKGROUND_CONTEXT).then(
						(at) => at && { at, counted: { searches: 1 } },
					),
				);
				return undefined;
			},
		});
		const hooks = [...(compaction.hooks ?? []), searches];
		thingHarness(object, SettingsKind, (things) => {
			nearest = things.at(-1);
			// Also while they are off, when they do nothing: switched off after a pause began, they still have to keep Pi
			// from summarizing it uncached.
			return nearest === undefined ? {} : { hooks };
		});
	});
});
