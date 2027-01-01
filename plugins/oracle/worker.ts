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
		description: "A second opinion on a hard bug, plan or risky decision from a strong model of another family.",
		when: "Use it when a wrong guess is costly: a bug you can't explain after a real try, a choice that is hard to undo, a plan with many unknowns. Not for routine work or what a test can tell you.",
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
