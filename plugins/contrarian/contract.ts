// The contrarian's tools kind (`contrarian.tools`): a switch per tool. One is seeded, so every session has them.
import { toolSwitches } from "@earendil-works/pi-roam/v1/harness";
import { contrarianPlugin } from "./plugin.ts";

/** `ask` is the asking agent's tool; the others are the subagent's. */
export const SWITCHES = ["ask", "search", "files", "run"] as const;

export const ContrarianKind = contrarianPlugin.thing("tools", toolSwitches(SWITCHES, "Contrarian"));
