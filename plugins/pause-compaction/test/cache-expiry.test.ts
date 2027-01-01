// When an idle conversation's cache entry expires, warming's refreshes counted.
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { cacheExpiry } from "../cache-expiry.ts";
import { GEMINI, OPUS } from "./support.ts";

const MINUTE = 60_000;

describe("cache expiry", () => {
	it("counts warming's refreshes for the half hour after the request", () => {
		// 5 minute TTL: refreshes every 270 s, six within the half hour, the entry ending a TTL after the last.
		assert.equal(cacheExpiry(OPUS, "short", 500_000, 0, true), 6 * 270_000 + 5 * MINUTE);
	});

	it("gives a prompt too small to warm its TTL alone", () => {
		assert.equal(cacheExpiry(OPUS, "short", 1_000, 0, true), 5 * MINUTE);
	});

	it("gives the long retention its hour, no refresh fitting in the half hour", () => {
		assert.equal(cacheExpiry(OPUS, "long", 500_000, 0, true), 60 * MINUTE);
	});

	it("gives its TTL alone where nothing is warmed", () => {
		assert.equal(cacheExpiry(OPUS, "short", 500_000, 0, false), 5 * MINUTE);
	});

	it("doesn't guess for a model without a lifetime", () => {
		assert.equal(cacheExpiry(GEMINI, "short", 500_000, 1_000, true), undefined);
	});
});
