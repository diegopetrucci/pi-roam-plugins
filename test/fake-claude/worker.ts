import { type Api, defineFacet, type Provider } from "@earendil-works/pi-roam/v1";
import { anthropicMessagesApi, type Model } from "@earendil-works/pi-roam/v1/worker";
import { thingHarness } from "@earendil-works/pi-roam/v1/worker/harness";
import { ModelProviderCode } from "@earendil-works/pi-roam/v1/worker/providers";
import { FakeClaude, PROVIDER, URL_ENV } from "./contract.ts";

export default defineFacet((_host, self) => {
  thingHarness(self, FakeClaude);
  self.contribute(ModelProviderCode, [{ kind: FakeClaude.name, load: async () => fakeClaude() }]);
});

/** pi-ai's own request code for Claude, sending to the test. */
function fakeClaude(): Provider {
  const claude = anthropicMessagesApi();
  const here = (model: Model<Api>, env: Readonly<Record<string, string>> | undefined) => ({
    ...model,
    baseUrl: env?.[URL_ENV] ?? "",
  });
  return {
    id: PROVIDER,
    name: "Fake Claude",
    auth: { apiKey: { name: "API key", resolve: async () => undefined } },
    chatApis: ["anthropic-messages"],
    getModels: () => [],
    stream: (model, context, options) => claude.stream(here(model, options?.env), context, options),
    streamSimple: (model, context, options) =>
      claude.streamSimple(here(model, options?.env), context, options),
  };
}
