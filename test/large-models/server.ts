import { constant, defineFacet, invalid } from "@earendil-works/pi-roam/v1";
import { DEFAULT_PROMPT_CACHE, type ModelsRefreshedAt } from "@earendil-works/pi-roam/v1/providers";
import { thingServer } from "@earendil-works/pi-roam/v1/server";
import {
  ModelDefinitions,
  ModelRows,
  modelInfo,
  modelRows,
} from "@earendil-works/pi-roam/v1/server/providers";
import { LargeKind, largePlugin, MODELS, TYPE } from "./contract.ts";

const Rows = largePlugin.local("rows", { version: 1, params: {}, members: { rows: ModelRows } });
const refused = async () => {
  throw invalid("args", "large-models: not in this test");
};

export default defineFacet((host, self) => {
  host.serve(Rows, (_params, object) => ({
    rows: modelRows(object, constant(MODELS.map(modelInfo))),
  }));
  thingServer(host, LargeKind, {
    implement: ({ self: object }) => ({
      info: constant({
        providerType: TYPE,
        providerName: "Large",
        method: "api_key" as const,
        status: "signedIn" as const,
        catalog: { kind: "listed" as const },
      }),
      models: object.list("models", object.get(Rows, {}).rows).value,
      modelsRefreshedAt: constant<ModelsRefreshedAt>({ kind: "none" }),
      promptCache: constant({ ...DEFAULT_PROMPT_CACHE, warm: false }),
      authorize: async () => ({ auth: { apiKey: "test" } }),
      signInAgain: refused,
      refreshModels: refused,
      setPromptCache: refused,
    }),
    making: async () => {},
  });
  self.contribute(ModelDefinitions, [
    {
      kind: LargeKind.name,
      definition: async (_thing, model) => MODELS.find(({ id }) => id === model),
      typed: async () => [],
    },
  ]);
});
