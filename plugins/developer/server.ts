import { defineFacet } from "@earendil-works/pi-roam/v1";
import { switchesValue } from "@earendil-works/pi-roam/v1/harness";
import { serveToolSwitches } from "@earendil-works/pi-roam/v1/server/harness";
import { DeveloperKind, SWITCHES } from "./contract.ts";
import { developerPlugin } from "./plugin.ts";

const Switches = developerPlugin.thingValue(DeveloperKind, "switches", switchesValue(SWITCHES));

export default defineFacet((host) => serveToolSwitches(host, DeveloperKind, SWITCHES, Switches));
