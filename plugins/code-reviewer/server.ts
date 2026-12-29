import { defineFacet } from "@earendil-works/pi-roam/v1";
import { switchesValue } from "@earendil-works/pi-roam/v1/harness";
import { serveToolSwitches } from "@earendil-works/pi-roam/v1/server/harness";
import { CodeReviewerKind, SWITCHES } from "./contract.ts";
import { codeReviewerPlugin } from "./plugin.ts";

const Switches = codeReviewerPlugin.thingValue(CodeReviewerKind, "switches", switchesValue(SWITCHES));

export default defineFacet((host) => serveToolSwitches(host, CodeReviewerKind, SWITCHES, Switches));
