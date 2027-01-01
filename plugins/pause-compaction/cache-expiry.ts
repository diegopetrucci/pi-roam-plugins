// When the prompt cache entry of a conversation's last request expires once the conversation is idle.
//
// The providers plugin's cache warming keeps the entry alive while that pays off: it sends the request again before
// the entry's lifetime (TTL) ends, for at most half an hour after the request, and never when pi-ai's prices say a
// refresh doesn't pay (`evaluateCacheWarming`). Warming tells no other plugin what it does, so this repeats its
// schedule: refreshes at every `getCacheWarmingDelayMs(ttl)` after the request while within that half hour, and the
// entry ends a TTL after the last. Where the estimate is wrong (a refresh that failed) the entry ends earlier, and a
// summary request sent after it pays for writing the prompt once, about what a compaction without the cache costs
// anyway. Nothing is warmed where the provider's "Keep cache warm" is off, nor for a subagent whose run ended.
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
} from "@earendil-works/pi-roam/v1/worker";

/** The retention a request asked for: the short or the long lifetime of its model's cache. */
export type Retention = "short" | "long";

/**
 * When the cache entry `model` wrote for a request of `promptTokens` sent at `sentAt` with `retention` expires, its
 * conversation idle since, counting the refreshes cache warming sends when it is `warmed` (see the file's head);
 * `undefined` for a model without a declared lifetime.
 */
export function cacheExpiry(
	model: Model<Api>,
	retention: Retention,
	promptTokens: number,
	sentAt: number,
	warmed: boolean,
): number | undefined {
	const declared = getPromptCacheTtlMs(model, { cacheRetention: retention });
	if (declared === undefined) return undefined;
	const delay = getCacheWarmingDelayMs(declared);
	if (!warmed || delay === undefined || evaluateCacheWarming(model, promptTokens, "idle").action !== "warm")
		return sentAt + declared;
	const refreshes = Math.floor(CACHE_WARMING_MAX_IDLE_AGE_MS / delay);
	return sentAt + refreshes * delay + declared;
}
