// A compaction's summary asked at the tail of the conversation's cached prompt.
//
// Durable's own summarizer sends the conversation as text in a new prompt, which matches nothing in the provider's
// cache: it pays the whole conversation as input. While the cache is warm the summary can come from the cache instead:
// the conversation's last request body exactly as it was sent (its system prompt, tools, thinking settings and cache
// markers), the messages since then (the last answer, a round's tool results), and a last user message asking for the
// summary. The provider reads everything up to the last request's cache marker from the cache. Only the messages are
// appended: a changed tool choice, thinking setting or tool list would make the provider drop the cached messages.
//
// pi-ai builds the request; its `onPayload` hook swaps the body it built (of the appended messages only) for the last
// request's body with those messages appended, in the API's own format. An API this file doesn't know gets no summary
// here, and Durable's summarizer runs.

import type { Api, AssistantMessage, Message } from "@earendil-works/pi-roam/v1/worker";
import type { Retention } from "./cache-expiry.ts";

/** Where each known API's request body keeps the conversation's messages. */
const MESSAGES_FIELD: Partial<Record<Api, string>> = {
	"anthropic-messages": "messages",
	"openai-completions": "messages",
	"openai-responses": "input",
	"azure-openai-responses": "input",
	"openai-codex-responses": "input",
	"google-generative-ai": "contents",
	"google-vertex": "contents",
};

/** Whether a summary can be asked at the tail of a request body of `api`. */
export function tailSupported(api: Api): boolean {
	return MESSAGES_FIELD[api] !== undefined;
}

/**
 * The last request's body `sent` with the messages of `built` (a body pi-ai built of the appended messages alone)
 * appended, as API `api` keeps them; `undefined` when either has no such list. Anthropic's cache markers are taken off
 * the appended messages: the last request's marker is the one read, and Anthropic refuses more than four.
 */
export function appendToBody(api: Api, sent: unknown, built: unknown): unknown {
	const field = MESSAGES_FIELD[api];
	if (field === undefined || !isRecord(sent) || !isRecord(built)) return undefined;
	const before = sent[field];
	const added = built[field];
	if (!Array.isArray(before) || !Array.isArray(added)) return undefined;
	return { ...sent, [field]: [...before, ...(api === "anthropic-messages" ? added.map(unmarked) : added)] };
}

/**
 * The cache retention a request body of `api` asked for: Anthropic's markers say the long one with `ttl: "1h"`; any
 * other body is taken as the short one, Pi Roam's default.
 */
export function retentionOf(api: Api, body: unknown): Retention {
	if (api !== "anthropic-messages" || !isRecord(body)) return "short";
	const blocks = [...asArray(body.system), ...asArray(body.tools), ...asArray(body.messages).flatMap(contentOf)];
	return blocks.some((block) => isRecord(block) && isRecord(block.cache_control) && block.cache_control.ttl === "1h")
		? "long"
		: "short";
}

/** The user message asking for the summary, with the focus a person gave (`/compact <instructions>`). */
export function summaryRequest(instructions: string | undefined, timestamp: number): Message {
	const focus = instructions === undefined ? "" : `\n\nAdditional focus: ${instructions}`;
	return { role: "user", content: [{ type: "text", text: `${TAIL_PROMPT}${focus}` }], timestamp };
}

/** The summary in `answer`: its text, when it answered with text alone and finished; `undefined` otherwise. */
export function summaryOf(answer: AssistantMessage): string | undefined {
	if (answer.stopReason !== "stop") return undefined;
	if (answer.content.some((part) => part.type === "toolCall")) return undefined;
	const text = answer.content
		.flatMap((part) => (part.type === "text" ? [part.text] : []))
		.join("")
		.trim();
	return text === "" ? undefined : text;
}

// Durable's summarization prompt (`packages/durable/src/harness/compaction.ts`, not exported), with the instruction to
// stop the work first: the model reads it as the next turn of its own conversation, with its tools still offered. This
// fork adds the sections on decisions, questions and running work. What people wrote is added to the summary by code
// (`kept-words.ts`), as no instruction makes a model repeat words exactly.
const TAIL_PROMPT = `Stop working on the task now: do not call any tools and do not answer anything in the conversation. The conversation is about to be compacted: everything above will be replaced by the summary you write now.

Create a structured context checkpoint summary that another LLM will use to continue the work. If the conversation starts with an earlier summary, preserve its information and fold the newer messages into it. What people wrote is added below your summary word for word, so don't copy their messages: say what they led to.

Use this EXACT format:

## Goal
[What is the user trying to accomplish? Can be multiple items if the session covers different tasks.]

## Constraints & Preferences
- [Any constraints, preferences, or requirements mentioned by user]
- [Or "(none)" if none were mentioned]

## Decisions & Permissions
- **[What was decided, allowed or refused]**: [by whom and when, in their own words where they matter] [what it covers and what it doesn't] [still open, or used up]
- [Never make a permission wider than the words that gave it: one that was given for one thing, once or under a condition stays that. If you are unsure whether something was allowed, write that it must be asked again]
- [Or "(none)" if none were made]

## Open Questions
- [Each question to a person that has no answer yet, word for word, with the choices and the recommendation given]
- [Questions others wait on you to answer]
- [Or "(none)" if there are none]

## Progress
### Done
- [x] [Completed tasks/changes]

### In Progress
- [ ] [Current work: who or what does it (agents, processes and schedules by their exact names), its state, its branch, pull request or other links, and what you wait for]

### Blocked
- [Issues preventing progress, if any]

## Key Decisions
- **[Technical decision of your own]**: [Brief rationale]

## Next Steps
1. [Ordered list of what should happen next]

## Critical Context
- [Any data, examples, or references needed to continue]
- [Or "(none)" if not applicable]

Keep each section concise. Preserve exact file paths, links, ids, function names, and error messages. Output only the summary.`;

/** An Anthropic message without cache markers on its content blocks. */
function unmarked(message: unknown): unknown {
	if (!isRecord(message) || !Array.isArray(message.content)) return message;
	return {
		...message,
		content: message.content.map((block: unknown) => {
			if (!isRecord(block) || block.cache_control === undefined) return block;
			const { cache_control: _marker, ...rest } = block;
			return rest;
		}),
	};
}

/** `value` when it is an array, else none. */
function asArray(value: unknown): readonly unknown[] {
	return Array.isArray(value) ? value : [];
}

/** An Anthropic message's content blocks. */
function contentOf(message: unknown): readonly unknown[] {
	return isRecord(message) ? asArray(message.content) : [];
}

/** Whether `value` is a JSON object: request bodies are the provider APIs' own, typed `unknown` by pi-ai. */
function isRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === "object" && value !== null && !Array.isArray(value);
}
