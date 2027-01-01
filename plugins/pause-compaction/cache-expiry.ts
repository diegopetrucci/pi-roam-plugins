// When the prompt cache entry of a conversation's last request expires once the conversation is idle.
//
// The providers plugin's cache warming keeps the entry alive while that pays off: it sends the request again before
// the entry's lifetime (TTL) ends, for at most half an hour after the request, and never when pi-ai's prices say a
// refresh doesn't pay (`evaluateCacheWarming`). Warming tells no other plugin what it does, so this repeats its
// schedule to know when to look: refreshes at every `getCacheWarmingDelayMs(ttl)` after the request while within that
// half hour, and the entry ends a TTL after the last. Nothing is warmed where the provider's "Keep cache warm" is off,
// nor for a subagent whose run ended.
//
// A refresh can also fail, or not be sent because the computer slept. So before anything is asked from the cache, the
// refreshes that were really made are counted (`refreshesMade`). Each is sent a delay after the one before at the
// earliest, so that many delays and a TTL after the request the entry still lives, whatever timers did meanwhile.
//
// A model without a declared lifetime (OpenAI's: its cache needs no marker and has no fixed lifetime) has no estimate:
// this fork does nothing rather than guess, where the original takes five minutes.

import {
	type Api,
	CACHE_WARMING_MAX_IDLE_AGE_MS,
	evaluateCacheWarming,
	getCacheWarmingDelayMs,
	getPromptCacheTtlMs,
	type Model,
	type Usage,
} from "@earendil-works/pi-roam/v1/worker";

/** The retention a request asked for: the short or the long lifetime of its model's cache. */
export type Retention = "short" | "long";

/** How many refreshes cache warming sends for a request of `promptTokens` while its conversation is idle. */
export function refreshesPlanned(model: Model<Api>, retention: Retention, promptTokens: number): number {
	const delay = delayOf(model, retention);
	if (delay === undefined || evaluateCacheWarming(model, promptTokens, "idle").action !== "warm") return 0;
	return Math.floor(CACHE_WARMING_MAX_IDLE_AGE_MS / delay);
}

/**
 * How many refreshes of a request were answered: each adds the request's prompt of `promptTokens` to what the
 * conversation's model read and wrote, `before` right after the request and `now`.
 */
export function refreshesMade(promptTokens: number, before: number, now: number): number {
	return promptTokens > 0 ? Math.max(0, Math.round((now - before) / promptTokens)) : 0;
}

/** The prompt tokens `usage` counts, cached or not. */
export const promptOf = ({ input, cacheRead, cacheWrite }: Pick<Usage, "input" | "cacheRead" | "cacheWrite">): number =>
	input + cacheRead + cacheWrite;

/**
 * When the cache entry `model` wrote for a request sent at `sentAt` with `retention` expires at the earliest, after
 * `refreshes`; `undefined` for a model without a declared lifetime.
 */
export function cacheExpiry(
	model: Model<Api>,
	retention: Retention,
	sentAt: number,
	refreshes: number,
): number | undefined {
	const declared = getPromptCacheTtlMs(model, { cacheRetention: retention });
	return declared === undefined ? undefined : sentAt + refreshes * (delayOf(model, retention) ?? 0) + declared;
}

function delayOf(model: Model<Api>, retention: Retention): number | undefined {
	const declared = getPromptCacheTtlMs(model, { cacheRetention: retention });
	return declared === undefined ? undefined : getCacheWarmingDelayMs(declared);
}
