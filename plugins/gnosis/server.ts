import { defineFacet } from "@earendil-works/pi-roam/v1";
import { switchesValue } from "@earendil-works/pi-roam/v1/harness";
import { serveToolSwitches } from "@earendil-works/pi-roam/v1/server/harness";
import { GnosisKind, SWITCHES } from "./contract.ts";
import { gnosisPlugin } from "./plugin.ts";

const Switches = gnosisPlugin.thingValue(GnosisKind, "switches", switchesValue(SWITCHES));

export default defineFacet((host) => serveToolSwitches(host, GnosisKind, SWITCHES, Switches));
