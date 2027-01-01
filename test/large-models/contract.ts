import { editor, obj, plugin } from "@earendil-works/pi-roam/v1";
import {
  type ModelId,
  ModelProvider,
  type ProviderTypeId,
} from "@earendil-works/pi-roam/v1/providers";

export const largePlugin = plugin("large-models");
export const TYPE = "large" as ProviderTypeId;

/** Which context window each model has. */
export const WINDOWS = { huge: 1_000_000, small: 200_000 } as const;

export const MODELS = Object.entries(WINDOWS).map(([id, contextWindow]) => ({
  id: id as ModelId,
  name: id,
  api: "large",
  provider: TYPE,
  baseUrl: "http://localhost:0",
  reasoning: false,
  input: ["text" as const],
  cost: { input: 5, output: 25, cacheRead: 0.5, cacheWrite: 6.25 },
  contextWindow,
  maxTokens: 64_000,
}));

export const LargeKind = largePlugin.thing("provider", {
  implements: ModelProvider,
  version: 2,
  make: { atLeast: editor, for: "people" },
  ticks: {},
  input: obj({}),
  seed: { name: "Large", input: {} },
});
