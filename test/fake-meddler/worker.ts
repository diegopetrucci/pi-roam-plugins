// What other plugins, or bad luck, do to a conversation. The last message of a person says what:
//   Omit: <words>              takes the first message with these words out of the context once the run ended
//   Replace: <words> => <new>  puts a new text in its place
//   Compact: <instructions>    starts a compaction with these instructions once the run ended
//   Interrupt the compaction.  sends a message just as a compaction begins, before later hooks see it
import { contribute, defineFacet, plugin, reportError } from "@earendil-works/pi-roam/v1";
import {
  CompactionTask,
  defineExtension,
  type EntryRecord,
  GenerationTask,
  hook,
} from "@earendil-works/pi-roam/v1/worker";
import { HarnessPlugins, SessionHarness } from "@earendil-works/pi-roam/v1/worker/harness";

const meddler = plugin("fake-meddler");

export default defineFacet((host) => {
  contribute(host, meddler.id("worker"), (object) => {
    const harness = object.registry(SessionHarness);
    const open = async (
      id: Parameters<NonNullable<typeof harness.value>["durable"]["conversation"]>[0],
      context: Parameters<NonNullable<typeof harness.value>["durable"]["conversation"]>[1],
    ) => {
      const conversation = await harness.value!.durable.conversation(id, context);
      const { items } = await conversation!.entries(
        { order: "ascending" },
        200,
        undefined,
        context,
      );
      const last = items.filter((entry) => entry.kind === "pi.harness.input").at(-1);
      return {
        conversation: conversation!,
        items,
        command: last === undefined ? "" : textOf(last),
      };
    };
    object.contribute(HarnessPlugins, [
      defineExtension({
        name: meddler.id("hooks"),
        hooks: [
          hook(GenerationTask, {
            onRunEnd: (_end, api, context) => {
              void (async () => {
                const { conversation, items, command } = await open(api.conversationId, context);
                const [, verb, rest = ""] = /(Omit|Replace|Compact): (.*)/.exec(command) ?? [];
                if (verb === undefined) return;
                if (verb === "Compact") return void (await conversation.compact(rest, context));
                const [words, text] = rest.split(" => ");
                const target = items.find((entry) => textOf(entry).includes(words!))!.id;
                const messages = [{ role: "user" as const, content: text ?? "", timestamp: 0 }];
                const edit =
                  verb === "Omit"
                    ? { target, action: "omit" as const }
                    : { target, action: "replace" as const, messages };
                await conversation.submit(
                  { type: "write", entry: { kind: meddler.id("edit"), edits: [edit] } },
                  context,
                );
              })().catch((error: unknown) => reportError("fake-meddler", error, context));
            },
          }),
          hook(CompactionTask, {
            beforeCompact: async (_compaction, api, context) => {
              const { conversation, command } = await open(api.conversationId, context);
              if (command.endsWith("Interrupt the compaction."))
                await conversation.submit(
                  {
                    type: "input",
                    content: "A message that came in between.",
                    whenBusy: "followUp",
                  },
                  context,
                );
              return undefined;
            },
          }),
        ],
      }),
    ]);
  });
});

const textOf = ({ model }: EntryRecord): string =>
  (model ?? [])
    .map(({ content }) =>
      typeof content === "string"
        ? content
        : content.map((part) => (part.type === "text" ? part.text : "")).join("\n"),
    )
    .join("\n");
