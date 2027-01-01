// When an idle conversation's cache entry expires, by the refreshes of Pi's cache warming that were made.
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { cacheExpiry, refreshesMade, refreshesPlanned } from "../cache-expiry.ts";
import { GEMINI, OPUS } from "./support.ts";

const MINUTE = 60_000;

describe("cache expiry", () => {
	it("expects warming's refreshes for the half hour after the request", () => {
		// 5 minute TTL: a refresh every 270 s, six within the half hour, the entry ending a TTL after the last.
		assert.equal(refreshesPlanned(OPUS, "short", 500_000), 6);
		assert.equal(cacheExpiry(OPUS, "short", 0, 6), 6 * 270_000 + 5 * MINUTE);
	});

	it("expects none for a prompt too small to warm, nor with the long retention's hour", () => {
		assert.equal(refreshesPlanned(OPUS, "short", 1_000), 0);
		assert.equal(refreshesPlanned(OPUS, "long", 500_000), 0);
		assert.equal(cacheExpiry(OPUS, "short", 0, 0), 5 * MINUTE);
		assert.equal(cacheExpiry(OPUS, "long", 0, 0), 60 * MINUTE);
	});

	it("doesn't guess for a model without a lifetime", () => {
		assert.equal(refreshesPlanned(GEMINI, "short", 500_000), 0);
		assert.equal(cacheExpiry(GEMINI, "short", 1_000, 0), undefined);
	});

	it("counts the refreshes that were answered", () => {
		assert.equal(refreshesMade(300_000, 900_000, 900_000), 0);
		assert.equal(refreshesMade(300_000, 900_000, 1_500_010), 2);
	});
});
