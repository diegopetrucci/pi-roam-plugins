// The gnosis tools kind (`gnosis.tools`): a switch per tool. One is seeded, so every session has them.
import { toolSwitches } from "@earendil-works/pi-roam/v1/harness";
import { gnosisPlugin } from "./plugin.ts";

/** Without `search`, agents aren't told of a project's entries either (`section.ts`). */
export const SWITCHES = ["search", "show", "latest", "topics", "write"] as const;

export const GnosisKind = gnosisPlugin.thing("tools", toolSwitches(SWITCHES, "Gnosis"));
