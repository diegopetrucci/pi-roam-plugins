// A pause with "Keep cache warm" on: compacted only while the cache is surely there, by the clock and by the refreshes
// that Pi really made. On a mocked clock and a stand-in for Durable, as half an hour and a sleeping computer are too slow
// and too rare for a real session.
import assert from "node:assert/strict";
import { afterEach, beforeEach, describe, it, mock } from "node:test";
import type { Api, Harness, Message, Model } from "@earendil-works/pi-roam/v1/worker";
import { CacheAwareCompaction } from "../cache-aware-compaction.ts";
import { OPUS } from "./support.ts";

const MINUTE = 60_000;
/** Between two refreshes. */
const DELAY = 4.5 * MINUTE;
const STEP = 1_000;
const PROMPT = 300_000;
/** The model names the provider made in Pi, and an answer the provider's type, under which Pi books the spend. */
const MODEL = { ...OPUS, provider: "provider-in-pi" } as Model<Api>;
const USAGE = { input: 0, cacheRead: PROMPT, cacheWrite: 0, output: 100 };

/** What the conversation's requests to the model read so far. */
let read: number;
/** The wall clock, and the process's own. */
let clock = Date.UTC(2027, 0, 1);
let own = 1_000;
let compactions: number;
let compaction: CacheAwareCompaction;

/** Lets what was started run as far as it can without the clock. */
const settle = async () => {
	for (let turn = 0; turn < 50; turn++) await Promise.resolve();
};
/** Time passes, the clock and the timers, in steps: a timer sees the clock as it is at the end of a step. */
const pass = async (ms: number) => {
	for (let left = ms; left > 0; left -= STEP) {
		clock += Math.min(STEP, left);
		own += Math.min(STEP, left);
		mock.timers.tick(Math.min(STEP, left));
		await settle();
	}
};
/** The computer sleeps: the wall clock goes on, the process's own and the timers don't. */
const sleep = (ms: number) => {
	clock += ms;
};
/** Pi refreshes the cache: a `DELAY` after the request or the refresh before. */
const refreshed = async (times: number) => {
	for (let at = 0; at < times; at++) {
		await pass(DELAY);
		read += PROMPT;
	}
};

/** A long conversation whose agent has just answered. */
async function begin() {
	read = PROMPT;
	compactions = 0;
	// Cast: what the compaction asks of Durable here, and no more.
	const harness = {
		conversation: async () => ({
			agent: async () => ({ model: { provider: MODEL.provider, modelId: MODEL.id } }),
			compact: async () => {
				compactions += 1;
				return 9;
			},
		}),
		commit: async (run: (tx: unknown) => unknown) => run({ conversation: async () => ({}) }),
		snapshot: async () => ({ models: { [`anthropic/${MODEL.id}`]: { ...USAGE, cacheRead: read } }, tools: {} }),
		waitForTask: async () => ({ state: { outcome: { status: "completed", result: {} } } }),
	} as unknown as Harness;
	compaction = new CacheAwareCompaction({
		harness: () => harness,
		busy: () => {},
		tokens: () => 200_000,
		warming: () => true,
		atRest: async () => true,
		period: () => ({ thing: "settings", period: 0 }),
		count: () => {},
		compacted: async () => {},
		answered: () => {},
	});
	const hooks: Record<string, (...args: unknown[]) => unknown> = {};
	for (const { handlers } of compaction.hooks ?? []) Object.assign(hooks, handlers);
	const api = { conversationId: 1 };
	hooks.beforeRequest!({ messages: [] as Message[] }, api);
	hooks.beforeProviderRequest!({ model: MODEL, payload: { messages: [] } }, api);
	hooks.afterResponse!({ stopReason: "stop", usage: USAGE, provider: "anthropic", model: MODEL.id }, api);
	hooks.onRunEnd!({}, api);
	await settle();
}

beforeEach(async () => {
	// A clock of its own beside the timers: `mock.timers` moves both together.
	mock.timers.enable({ apis: ["setTimeout"] });
	mock.method(Date, "now", () => clock);
	mock.method(performance, "now", () => own);
	await begin();
});
afterEach(() => {
	compaction.close();
	mock.timers.reset();
	mock.restoreAll();
});

describe("a pause while Pi keeps the cache warm", () => {
	it("is compacted a minute before the last refresh's entry expires", async () => {
		await refreshed(6);
		await pass(4 * MINUTE - 1_000);
		assert.equal(compactions, 0);
		await pass(1_000);
		assert.equal(compactions, 1);
	});

	it("isn't compacted when a refresh failed or was slept through: the cache is gone by then", async () => {
		for (const made of [0, 3, 5]) {
			compaction.close();
			await begin();
			await refreshed(made);
			await pass(40 * MINUTE);
			assert.equal(compactions, 0, `${made} refreshes`);
		}
	});

	it("goes by the clock when the timers stood still while the computer slept", async () => {
		await refreshed(6);
		sleep(2 * MINUTE);
		// The countdown ends two minutes late: the entry expired a minute ago.
		await pass(4 * MINUTE);
		assert.equal(compactions, 0);
	});

	it("isn't compacted when the wall clock was set back and so makes the expired entry look young", async () => {
		await pass(MINUTE);
		clock -= 30 * MINUTE;
		await pass(40 * MINUTE);
		assert.equal(compactions, 0);
	});

	it("is compacted after a sleep so short that the entry still lives", async () => {
		await refreshed(6);
		sleep(MINUTE / 2);
		await pass(4 * MINUTE);
		assert.equal(compactions, 1);
	});
});
