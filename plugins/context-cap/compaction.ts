/** Each model's context window in tokens, by `provider/model` as Durable's `modelOverrides` name it. */
export type Windows = Readonly<Record<string, number>>;

/** Durable's own `reserveTokens`: the room it keeps free at the end of any window. */
const RESERVE = 16_384;

/** Durable's compaction settings as far as the cap sets them; none while no model is larger. */
export type Capped = {
	compaction?: { modelOverrides: Record<string, { reserveTokens: number }> };
};

/**
 * The run settings that have Durable compact as if no window were larger than `limit`. The window itself stays the
 * model's: requests near the limit, and the one that summarizes, keep their whole room.
 */
export function cappedAt(limit: number, windows: Windows): Capped {
	const large = Object.entries(windows).filter(([, window]) => window > limit);
	if (large.length === 0) return {};
	return {
		compaction: {
			modelOverrides: Object.fromEntries(
				large.map(([model, window]) => [model, { reserveTokens: window - limit + RESERVE }]),
			),
		},
	};
}
