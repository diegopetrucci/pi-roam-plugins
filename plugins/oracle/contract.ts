// The oracle's tools kind (`oracle.tools`): a switch per tool. One is seeded, so every session has them.
import { toolSwitches } from "@earendil-works/pi-roam/v1/harness";
import { oraclePlugin } from "./plugin.ts";

/** `ask` is the asking agent's tool; the others are the subagent's. */
export const SWITCHES = ["ask", "search", "files", "run"] as const;

export const OracleKind = oraclePlugin.thing("tools", toolSwitches(SWITCHES, "Oracle"));
