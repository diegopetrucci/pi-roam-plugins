import { constant, defineFacet, invalid, obj, str } from "@earendil-works/pi-roam/v1";
import { type ModelsRefreshedAt, PromptCache } from "@earendil-works/pi-roam/v1/providers";
import { thingServer } from "@earendil-works/pi-roam/v1/server";
import {
  ModelDefinitions,
  ModelRows,
  modelInfo,
  modelRows,
  setPromptCache,
} from "@earendil-works/pi-roam/v1/server/providers";
import { FakeClaude, fakePlugin, MODELS, PROVIDER, URL_ENV } from "./contract.ts";

const Url = fakePlugin.thingValue(FakeClaude, "url", {
  version: 1,
  schema: obj({ url: str() }),
  empty: { url: "" },
});
const Cache = fakePlugin.thingValue(FakeClaude, "cache", {
  version: 1,
  schema: PromptCache,
  // Kept warm, a cache would live half an hour more.
  empty: { retention: "short", warm: false },
});
const Rows = fakePlugin.local("rows", { version: 1, params: {}, members: { rows: ModelRows } });
const INFOS = MODELS.map(modelInfo);
const refused = async () => {
  throw invalid("args", "fake-claude: there is nothing to do");
};

export default defineFacet((host, self) => {
  host.serve(Rows, (_params, object) => ({ rows: modelRows(object, constant(INFOS)) }));
  thingServer(host, FakeClaude, {
    values: [Url, Cache],
    implement: ({ thing, self: object }) => {
      const url = Url.at(object, thing);
      const cache = Cache.at(object, thing);
      return {
        info: constant({
          providerType: PROVIDER,
          providerName: "Fake Claude",
          method: "api_key" as const,
          status: "signedIn" as const,
          catalog: { kind: "listed" as const },
        }),
        models: object.list("models", object.get(Rows, {}).rows).value,
        modelsRefreshedAt: constant<ModelsRefreshedAt>({ kind: "none" }),
        promptCache: cache.value,
        authorize: async () => ({
          auth: { apiKey: "test" },
          env: { [URL_ENV]: url.value.value.url },
        }),
        setPromptCache: (change, ctx) => setPromptCache(cache, change, ctx),
        signInAgain: refused,
        refreshModels: refused,
      };
    },
    making: async ({ thing, input }, ctx) => {
      await Url.start(thing, input, ctx);
    },
  });
  self.contribute(ModelDefinitions, [
    {
      kind: FakeClaude.name,
      definition: async (_thing, model) => MODELS.find(({ id }) => id === model),
    },
  ]);
});
