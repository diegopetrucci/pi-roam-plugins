import { defineFacet } from "@earendil-works/pi-roam/v1";
import { switchesValue } from "@earendil-works/pi-roam/v1/harness";
import { serveToolSwitches } from "@earendil-works/pi-roam/v1/server/harness";
import { OracleKind, SWITCHES } from "./contract.ts";
import { oraclePlugin } from "./plugin.ts";

const Switches = oraclePlugin.thingValue(OracleKind, "switches", switchesValue(SWITCHES));

export default defineFacet((host) => serveToolSwitches(host, OracleKind, SWITCHES, Switches));
