// A model with Claude Opus 5.6's prices whose cache lives just over a minute, so that a
// countdown is due in seconds; or half a minute, so that Pi refreshes it after twenty seconds where it is kept warm.
import { editor, obj, plugin, str } from "@earendil-works/pi-roam/v1";
import {
  type ModelId,
  ModelProvider,
  type ProviderTypeId,
} from "@earendil-works/pi-roam/v1/providers";

export const fakePlugin = plugin("fake-claude");

export const FakeClaude = fakePlugin.thing("provider", {
  implements: ModelProvider,
  version: 1,
  make: { atLeast: editor, for: "people" },
  ticks: {},
  input: obj({ url: str() }),
});

export const PROVIDER = "fake-claude" as ProviderTypeId;

const model = (id: string, promptCache?: { readonly short: number }) => ({
  id: id as ModelId,
  name: id,
  api: "anthropic-messages",
  provider: PROVIDER,
  baseUrl: "http://localhost:0",
  reasoning: false,
  input: ["text" as const],
  cost: { input: 4, output: 20, cacheRead: 0.2, cacheWrite: 5 },
  contextWindow: 1_000_000,
  maxTokens: 64_000,
  ...(promptCache && { promptCache }),
});

export const MODELS = [
  model("minute", { short: 63 }),
  model("half-minute", { short: 30 }),
  model("unknown"),
];

/** The environment value a request carries the test's address in. */
export const URL_ENV = "FAKE_CLAUDE_URL";
