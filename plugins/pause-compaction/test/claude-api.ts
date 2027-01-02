// Claude's Messages API as a test answers it: each request's body is kept, and `answer` says what comes back.
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";

export type Body = {
	readonly system?: unknown;
	readonly tools?: readonly unknown[];
	readonly max_tokens?: number;
	readonly messages: readonly { readonly role: string; readonly content: unknown }[];
};

export type Answer = {
	readonly text?: string;
	readonly call?: { readonly tool: string; readonly args: object };
	readonly usage?: {
		readonly input?: number;
		readonly read?: number;
		readonly write?: number;
		readonly output?: number;
	};
	/** Answers with this HTTP status instead. */
	readonly status?: number;
	/** Waits for it before answering. */
	readonly after?: Promise<void>;
};

export type ClaudeApi = {
	readonly url: string;
	readonly requests: Body[];
	close(): Promise<void>;
};

export const SUMMARY_REQUEST = "Stop working on the task now";

/** What the last message of `body` says. */
export const lastText = ({ messages }: Body): string => textOf(messages.at(-1)?.content);

export function textOf(content: unknown): string {
	if (typeof content === "string") return content;
	if (!Array.isArray(content)) return "";
	return content.map((part: { text?: string; content?: unknown }) => part.text ?? textOf(part.content)).join("\n");
}

export async function claudeApi(answer: (body: Body, requests: readonly Body[]) => Answer): Promise<ClaudeApi> {
	const requests: Body[] = [];
	const server = createServer((request, response) => {
		const chunks: Buffer[] = [];
		request.on("data", (chunk: Buffer) => chunks.push(chunk));
		request.on("end", async () => {
			const body = JSON.parse(Buffer.concat(chunks).toString("utf8")) as Body;
			requests.push(body);
			const { text, call, usage = {}, status, after } = answer(body, requests);
			await after;
			if (status !== undefined) {
				response.writeHead(status, { "content-type": "application/json" });
				response.end(JSON.stringify({ type: "error", error: { type: "invalid_request_error", message: "No." } }));
				return;
			}
			const counted = {
				input_tokens: usage.input ?? 10,
				cache_read_input_tokens: usage.read ?? 0,
				cache_creation_input_tokens: usage.write ?? 0,
				output_tokens: usage.output ?? 10,
			};
			response.writeHead(200, { "content-type": "text/event-stream" });
			const send = (type: string, data: object) =>
				response.write(`event: ${type}\ndata: ${JSON.stringify({ type, ...data })}\n\n`);
			send("message_start", {
				message: {
					id: `msg_${requests.length}`,
					type: "message",
					role: "assistant",
					model: "fake",
					content: [],
					usage: counted,
				},
			});
			const block =
				call === undefined
					? { type: "text", text: "" }
					: { type: "tool_use", id: `toolu_${requests.length}`, name: call.tool, input: {} };
			send("content_block_start", { index: 0, content_block: block });
			send("content_block_delta", {
				index: 0,
				delta:
					call === undefined
						? { type: "text_delta", text: text ?? "ok" }
						: { type: "input_json_delta", partial_json: JSON.stringify(call.args) },
			});
			send("content_block_stop", { index: 0 });
			send("message_delta", {
				delta: { stop_reason: call === undefined ? "end_turn" : "tool_use", stop_sequence: null },
				usage: counted,
			});
			send("message_stop", {});
			response.end();
		});
	});
	await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
	return {
		url: `http://127.0.0.1:${(server.address() as AddressInfo).port}`,
		requests,
		close: () =>
			new Promise((resolve) => {
				server.closeAllConnections();
				server.close(() => resolve());
			}),
	};
}
