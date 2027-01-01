/** Each model's context window in tokens, by `provider/model` as Durable's `modelOverrides` name it. */
export type Windows = Readonly<Record<string, number>>;

/** Durable's compaction settings as far as the cap sets them; none while no model is larger. */
export type Capped = {
	compaction?: { modelOverrides: Record<string, { reserveTokens: number; backgroundTokens: number }> };
};

/** Durable's own `reserveTokens`: what it keeps free for the answer at the end of any window. */
const RESERVE = 16_384;

/**
 * How far below the limit compacting starts in the background, in tokens. Half of Durable's 32,768, so that more of the
 * limit is used; with less, agents at work would more often reach the limit first, and wait.
 */
const BACKGROUND = 16_384;

/**
 * The run settings that have Durable compact before a request of more than `limit` tokens, for each model that it would
 * let go further. The window itself stays the model's: the answer has its room above the limit, and the request that
 * summarizes has all of it.
 */
export function cappedAt(limit: number, windows: Windows): Capped {
	const large = Object.entries(windows).filter(([, window]) => window - RESERVE > limit);
	if (large.length === 0) return {};
	return {
		compaction: {
			modelOverrides: Object.fromEntries(
				large.map(([model, window]) => [model, { reserveTokens: window - limit, backgroundTokens: BACKGROUND }]),
			),
		},
	};
}
