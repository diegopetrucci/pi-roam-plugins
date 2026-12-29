import { defineFacet } from "@earendil-works/pi-roam/v1";
import { switchesValue } from "@earendil-works/pi-roam/v1/harness";
import { serveToolSwitches } from "@earendil-works/pi-roam/v1/server/harness";
import { DeveloperKind, SWITCHES } from "./contract.ts";
import { developerPlugin } from "./plugin.ts";

/** Version 1 knew only the switch `implement`: what it stored is valid as it is. */
const Switches = developerPlugin.thingValue(DeveloperKind, "switches", {
	...switchesValue(SWITCHES),
	version: 2,
	migrate: (old) => old as string[],
});

export default defineFacet((host) => serveToolSwitches(host, DeveloperKind, SWITCHES, Switches));
