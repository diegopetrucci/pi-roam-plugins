// The cache-aware compaction on a session's worker (`cache-aware-compaction.ts`): Durable hooks in every conversation,
// through an always-installed extension. An armed countdown keeps the worker alive; a harness closing or replaced
// forgets what it tracked.

import { contribute, defineFacet } from "@earendil-works/pi-roam/v1";
import { defineExtension, WorkerBusy } from "@earendil-works/pi-roam/v1/worker";
import { HarnessPlugins, SessionHarness } from "@earendil-works/pi-roam/v1/worker/harness";
import { CacheAwareCompaction } from "./cache-aware-compaction.ts";
import { compactionPlugin } from "./plugin.ts";

export default defineFacet((host) => {
	contribute(host, compactionPlugin.id("worker"), (object) => {
		const harness = object.registry(SessionHarness);
		const armed = object.writable(0);
		object.contribute(WorkerBusy, armed);
		const compaction = new CacheAwareCompaction({
			harness: () => (harness.value?.closing === false ? harness.value.durable : undefined),
			busy: (delta) => armed.set(armed.value + delta),
		});
		object.open(
			async () => compaction,
			() => compaction.close(),
		);
		object.on(harness, () => compaction.reconcile());
		object.contribute(HarnessPlugins, [
			defineExtension({ name: compactionPlugin.id("cache-aware"), hooks: compaction.hooks }),
		]);
	});
});
