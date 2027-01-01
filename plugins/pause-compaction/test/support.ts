// Models for the tests, with the prices and cache lifetimes pi-ai's catalog gives them.

import type { Api, Model } from "@earendil-works/pi-roam/v1/worker";

/** A chat model of `api` with `cost` (dollars per million tokens), `contextWindow` and `promptCache` (seconds). */
function model(
	id: string,
	api: Api,
	cost: Model<Api>["cost"],
	contextWindow: number,
	promptCache?: Model<Api>["promptCache"],
): Model<Api> {
	return {
		id,
		name: id,
		api,
		provider: "test",
		baseUrl: "https://example.invalid",
		reasoning: true,
		input: ["text"],
		cost,
		contextWindow,
		maxTokens: 64_000,
		...(promptCache === undefined ? {} : { promptCache }),
	} as Model<Api>;
}

/** Claude Opus 4.8: 1M window, flat prices, 5 minute and 1 hour cache lifetimes. */
export const OPUS = model(
	"claude-opus-4-8",
	"anthropic-messages",
	{ input: 5, output: 25, cacheRead: 0.5, cacheWrite: 6.25 },
	1_000_000,
	{ short: 300, long: 3600 },
);

/** Claude Sonnet 4.6. */
export const SONNET = model(
	"claude-sonnet-4-6",
	"anthropic-messages",
	{ input: 3, output: 15, cacheRead: 0.3, cacheWrite: 3.75 },
	1_000_000,
	{ short: 300, long: 3600 },
);

/** Gemini 3.1 Pro: a long-context tier above 200K, no cache write price, no declared lifetime. */
export const GEMINI = model(
	"gemini-3.1-pro-preview",
	"google-generative-ai",
	{
		input: 2,
		output: 12,
		cacheRead: 0.2,
		cacheWrite: 0,
		tiers: [{ inputTokensAbove: 200_000, input: 4, output: 18, cacheRead: 0.4, cacheWrite: 0 }],
	},
	1_048_576,
);

/** GPT-5.5: a 272K window, no cache write price, no declared lifetime. */
export const GPT = model(
	"gpt-5.5",
	"openai-responses",
	{ input: 5, output: 30, cacheRead: 0.5, cacheWrite: 0 },
	272_000,
);

/** A model without prices (a local one). */
export const FREE = model(
	"local",
	"openai-completions",
	{ input: 0, output: 0, cacheRead: 0, cacheWrite: 0 },
	1_000_000,
);
