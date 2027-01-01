// The cache-aware compaction on a session's worker (`cache-aware-compaction.ts`): Durable hooks in every conversation,
// while the settings nearest to the session are on. An armed countdown keeps the worker alive; a harness closing or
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
	againWhen,
	HarnessPlugins,
	type HeldThing,
	HeldThings,
	SessionHarness,
	SessionSettings,
	thingHarness,
} from "@earendil-works/pi-roam/v1/worker/harness";
import { atRest } from "./at-rest.ts";
import { CacheAwareCompaction } from "./cache-aware-compaction.ts";
import { type Counted, SettingsKind } from "./contract.ts";
import { pausePlugin } from "./plugin.ts";
import { compacted, wasCompacted, wentOn } from "./results.ts";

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
		const count = async (counted: Counted | undefined) => {
			if (counted !== undefined) await inEffect()?.count(counted, BACKGROUND_CONTEXT);
		};
		const counting = (work: Promise<Counted | undefined>) => {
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
			atRest: (durable, conversation, context) => atRest(durable, conversation, settings.value, context),
			compacted: async (result) => count(await compacted(result, BACKGROUND_CONTEXT)),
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
					wasCompacted(durable, api.conversationId, BACKGROUND_CONTEXT).then((was) =>
						was ? { searches: 1 } : undefined,
					),
				);
				return undefined;
			},
		});
		const hooks = [...(compaction.hooks ?? []), searches];
		thingHarness(object, SettingsKind, (things) => {
			nearest = things.at(-1);
			const now = inEffect();
			if (now === undefined) return {};
			return {
				...(now.settings.value.on ? { hooks } : {}),
				again: againWhen([now.settings], ({ on }) => on),
			};
		});
	});
});
