// The code reviewer's tools kind (`code-reviewer.tools`): a switch per tool. One is seeded, so every session has them.
import { toolSwitches } from "@earendil-works/pi-roam/v1/harness";
import { codeReviewerPlugin } from "./plugin.ts";

/** `review` is the asking agent's tool; the others are the subagent's. */
export const SWITCHES = ["review", "search", "files", "run"] as const;

export const CodeReviewerKind = codeReviewerPlugin.thing("tools", toolSwitches(SWITCHES, "Code reviewer"));
