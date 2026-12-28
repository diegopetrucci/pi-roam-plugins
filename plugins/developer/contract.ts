// The developer's tools kind (`developer.tools`): a switch per tool. One is seeded, so every session has them.
import { toolSwitches } from "@earendil-works/pi-roam/v1/harness";
import { developerPlugin } from "./plugin.ts";

/** `implement` is the asking agent's tool; the others are the subagent's. */
export const SWITCHES = ["implement", "write", "edit"] as const;

export const DeveloperKind = developerPlugin.thing("tools", toolSwitches(SWITCHES, "Developer"));
