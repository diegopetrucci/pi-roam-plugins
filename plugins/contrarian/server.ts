import { defineFacet } from "@earendil-works/pi-roam/v1";
import { switchesValue } from "@earendil-works/pi-roam/v1/harness";
import { serveToolSwitches } from "@earendil-works/pi-roam/v1/server/harness";
import { ContrarianKind, SWITCHES } from "./contract.ts";
import { contrarianPlugin } from "./plugin.ts";

const Switches = contrarianPlugin.thingValue(ContrarianKind, "switches", switchesValue(SWITCHES));

export default defineFacet((host) => serveToolSwitches(host, ContrarianKind, SWITCHES, Switches));
