// The developer's tools kind (`developer.tools`): a switch for its one tool. One is seeded, so every session has it.
import { toolSwitches } from "@earendil-works/pi-roam/v1/harness";
import { developerPlugin } from "./plugin.ts";

export const SWITCHES = ["implement"] as const;

export const DeveloperKind = developerPlugin.thing("tools", toolSwitches(SWITCHES, "Developer"));
