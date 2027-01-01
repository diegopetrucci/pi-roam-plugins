import { contribute, defineFacet, plugin } from "@earendil-works/pi-roam/v1";
import { defineExtension } from "@earendil-works/pi-roam/v1/worker";
import { HarnessPlugins } from "@earendil-works/pi-roam/v1/worker/harness";

const original = plugin("mitsuhiko.compaction");

export default defineFacet((host) => {
  contribute(host, original.id("worker"), (object) => {
    object.contribute(HarnessPlugins, [
      defineExtension({ name: original.id("cache-aware"), hooks: [] }),
    ]);
  });
});
