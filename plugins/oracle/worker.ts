import { defineFacet } from "@earendil-works/pi-roam/v1";
import { OracleKind, SWITCHES } from "./contract.ts";
import { inspectNotes, inspectTools } from "./shared/inspect.ts";
import { strongestElsewhere } from "./shared/models.ts";
import { serveSubagent } from "./shared/subagent.ts";

/** Sol models of these versions think at `high`; the others at `xhigh`, or the most they can. */
const SOL = /\bgpt-(5\.6|6|6\.1)-sol([:-]batch)?(\s|$)/i;

const PROMPT = `You are Oracle, a high-reasoning coding assistant.
Your job is analysis, debugging, planning, review, and second opinions.
Use the available tools to inspect the repository and gather evidence.
Never claim to have changed files or run mutating actions.
Be concrete. Reference file paths, symbols, commands, and risks when helpful.
Prefer short sections and finish with a concise 'Bottom line' summary.

${inspectNotes("oracle__tools")}`;

export default defineFacet((host, self) =>
	serveSubagent(host, self, OracleKind, SWITCHES, {
		title: "Oracle",
		plugin: "oracle",
		verb: "ask",
		description: "Ask when a bug stays unclear or a guess is costly: a second opinion by another strong model.",
		when: "It runs on another family's model where there is one. Use it after a real try at the bug, for a choice that is hard to undo, or for a plan with many unknowns. Not for routine work or what a test can tell you.",
		minutes: 45,
		prompt: PROMPT,
		tools: ["read"],
		ownTools: (namespace) => inspectTools(namespace, "Oracle"),
		models: {
			pick: strongestElsewhere,
			thinking: ({ reasoning, model }) => (!reasoning ? "off" : SOL.test(model) ? "high" : "xhigh"),
		},
	}),
);
