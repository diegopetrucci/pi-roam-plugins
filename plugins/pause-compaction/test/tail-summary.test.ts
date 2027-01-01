// The summary request at the tail of the cached request: the body as sent, the new messages appended.
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { AssistantMessage } from "@earendil-works/pi-roam/v1/worker";
import { appendToBody, retentionOf, summaryOf, summaryRequest, tailSupported } from "../tail-summary.ts";

const MARK = { type: "ephemeral" };

describe("appending to a request body", () => {
	it("keeps Anthropic's body as sent and takes the markers off the appended messages", () => {
		const sent = {
			model: "claude-opus-4-8",
			system: [{ type: "text", text: "be brief", cache_control: MARK }],
			tools: [{ name: "read" }],
			thinking: { type: "adaptive" },
			messages: [{ role: "user", content: [{ type: "text", text: "hi", cache_control: MARK }] }],
		};
		const built = {
			model: "claude-opus-4-8",
			messages: [
				{ role: "assistant", content: [{ type: "text", text: "hello" }] },
				{ role: "user", content: [{ type: "text", text: "summarize", cache_control: MARK }] },
			],
		};
		assert.deepEqual(appendToBody("anthropic-messages", sent, built), {
			...sent,
			messages: [
				sent.messages[0],
				built.messages[0],
				{ role: "user", content: [{ type: "text", text: "summarize" }] },
			],
		});
		// The body as sent stays the same object the cache was written from: same prefix.
		assert.equal((appendToBody("anthropic-messages", sent, built) as typeof sent).messages[0], sent.messages[0]);
	});

	it("appends to OpenAI Responses' input and Gemini's contents", () => {
		const input = { prompt_cache_key: "s", input: [{ role: "user", content: "a" }] };
		assert.deepEqual(appendToBody("openai-responses", input, { input: [{ role: "user", content: "b" }] }), {
			prompt_cache_key: "s",
			input: [
				{ role: "user", content: "a" },
				{ role: "user", content: "b" },
			],
		});
		const contents = { contents: [{ role: "user", parts: [] }], config: {} };
		assert.deepEqual(appendToBody("google-generative-ai", contents, { contents: [{ role: "model", parts: [] }] }), {
			contents: [
				{ role: "user", parts: [] },
				{ role: "model", parts: [] },
			],
			config: {},
		});
	});

	it("answers nothing for an unknown API or a body without its list", () => {
		assert.equal(tailSupported("bedrock-converse-stream"), false);
		assert.equal(appendToBody("bedrock-converse-stream", { messages: [] }, { messages: [] }), undefined);
		assert.equal(appendToBody("anthropic-messages", { prompt: "x" }, { messages: [] }), undefined);
	});
});

describe("retention", () => {
	it("reads Anthropic's one-hour markers as the long retention", () => {
		const long = {
			messages: [{ role: "user", content: [{ type: "text", text: "x", cache_control: { ...MARK, ttl: "1h" } }] }],
		};
		assert.equal(retentionOf("anthropic-messages", long), "long");
		assert.equal(retentionOf("anthropic-messages", { system: [{ type: "text", cache_control: MARK }] }), "short");
		assert.equal(retentionOf("openai-responses", long), "short");
	});
});

describe("the summary", () => {
	it("asks with the focus a person gave", () => {
		const request = summaryRequest("the parser", 5);
		assert.equal(request.role, "user");
		assert.match(JSON.stringify(request.content), /do not call any tools[\s\S]*Additional focus: the parser/);
	});

	it("takes the text of a finished answer, nothing from a tool call or a cut answer", () => {
		const answer = (stopReason: AssistantMessage["stopReason"], content: AssistantMessage["content"]) =>
			({ role: "assistant", stopReason, content }) as AssistantMessage;
		assert.equal(
			summaryOf(
				answer("stop", [
					{ type: "thinking", thinking: "hm" },
					{ type: "text", text: " ## Goal " },
				]),
			),
			"## Goal",
		);
		assert.equal(
			summaryOf(answer("toolUse", [{ type: "toolCall", id: "1", name: "read", arguments: {} }])),
			undefined,
		);
		assert.equal(summaryOf(answer("length", [{ type: "text", text: "## Goal" }])), undefined);
		assert.equal(summaryOf(answer("stop", [])), undefined);
	});
});
