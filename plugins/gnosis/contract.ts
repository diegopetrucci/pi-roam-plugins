// The gnosis tools kind (`gnosis.tools`): a switch per tool. One is seeded, so every session has them.
import { toolSwitches } from "@earendil-works/pi-roam/v1/harness";
import { gnosisPlugin } from "./plugin.ts";

/** Without `help`, agents aren't told of a project's entries either (`section.ts`). */
export const SWITCHES = ["help", "search", "show", "latest", "topics", "write", "edit", "verify", "rm"] as const;

export const GnosisKind = gnosisPlugin.thing("tools", toolSwitches(SWITCHES, "Gnosis"));
