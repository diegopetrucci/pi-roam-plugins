// Answers "say <n>" with about n tokens of text, "run <code>" with a script in code mode, anything else with
// "ok", and a request to summarize with a short summary. Each request is a line in the file LARGE_MODELS_LOG names.
import { appendFileSync } from "node:fs";
import { defineFacet, type Provider } from "@earendil-works/pi-roam/v1";
import {
  fauxAssistantMessage,
  fauxProvider,
  fauxToolCall,
  type Message,
} from "@earendil-works/pi-roam/v1/worker";
import { thingHarness } from "@earendil-works/pi-roam/v1/worker/harness";
import { ModelProviderCode } from "@earendil-works/pi-roam/v1/worker/providers";
import { LargeKind, TYPE } from "./contract.ts";

export default defineFacet((_host, self) => {
  thingHarness(self, LargeKind);
  self.contribute(ModelProviderCode, [{ kind: LargeKind.name, load: async () => provider() }]);
});

const textOf = ({ content }: Message): string =>
  typeof content === "string"
    ? content
    : content
        .map((block) => ("text" in block && typeof block.text === "string" ? block.text : ""))
        .join("\n");

function provider(): Provider {
  const faux = fauxProvider({ provider: TYPE, tokenSize: { min: 5000, max: 5000 } });
  return {
    ...faux.provider,
    streamSimple: (model, context, options) => {
      const { messages } = context;
      const summary = messages.some(
        (message) => message.role === "system" && /summarization/.test(textOf(message)),
      );
      const last = messages.at(-1)!;
      const asked = last.role === "user" ? /\b(say|run) (.+)/.exec(textOf(last)) : null;
      const tokens = Math.round(
        messages.reduce((sum, message) => sum + textOf(message).length, 0) / 4,
      );
      const file = process.env.LARGE_MODELS_LOG;
      if (file)
        appendFileSync(
          file,
          `${JSON.stringify({ summary, model: model.id, window: model.contextWindow, tokens, last: textOf(last).slice(-200) })}\n`,
        );
      faux.setResponses([
        summary
          ? fauxAssistantMessage("A short summary.")
          : asked?.[1] === "say"
            ? fauxAssistantMessage("word".repeat(Number.parseInt(asked[2]!, 10)))
            : asked?.[1] === "run"
              ? fauxAssistantMessage(
                  [
                    fauxToolCall("codemode", {
                      code: asked[2]!,
                    }),
                  ],
                  { stopReason: "toolUse" },
                )
              : fauxAssistantMessage("ok"),
      ]);
      return faux.provider.streamSimple(model, context, options);
    },
  };
}
