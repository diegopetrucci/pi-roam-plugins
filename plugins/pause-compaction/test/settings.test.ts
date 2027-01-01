// Who may change the settings of compacting in pauses, and what agents may do with them: read, and count.
import assert from "node:assert/strict";
import { afterEach, beforeEach, describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { BACKGROUND_CONTEXT as context, type IdOf, Workspace, type WorkspaceId } from "@earendil-works/pi-roam/v1";
import { ids, type KindServer, kindServer, refused } from "@earendil-works/pi-roam/v1/testing";
import { FIRST_SETTINGS, NO_TALLY, SettingsKind } from "../contract.ts";
import { pausePlugin } from "../plugin.ts";
import server from "../server.ts";

const ROOT = fileURLToPath(new URL("../", import.meta.url));
const SESSION = ids.session("session-1");
const AGENT = { kind: "worker", session: SESSION } as const;

let n: KindServer<typeof SettingsKind>;
let place: WorkspaceId;
let settings: IdOf<typeof SettingsKind>;
beforeEach(async () => {
	n = await kindServer({ name: pausePlugin.name, root: ROOT, server }, SettingsKind, context);
	place = await n.workspace(SESSION);
	settings = await n.thingIn(place);
});
afterEach(() => n.close());

describe("the settings", () => {
	it("start on, from 200,000 tokens", () =>
		n.holding(AGENT, place, settings, async (held) => {
			assert.deepEqual(held.settings!.value, { on: true, tokens: 200_000 });
			assert.deepEqual(held.settings!.value, FIRST_SETTINGS);
		}));

	it("are changed by people, one at a time", async () => {
		const diego = await n.person("Diego", place);
		await n.holding(diego, place, settings, async (held, ctx) => {
			await held.change!({ tokens: 300_000 }, ctx);
			await held.change!({ on: false }, ctx);
			assert.deepEqual(held.settings!.value, { on: false, tokens: 300_000 });
			await assert.rejects(held.change!({ tokens: 10 }, ctx), /expected >= 50000/);
		});
	});

	it("can't be changed, reset or disabled by an agent, also an Editor", async () => {
		await n.holding(AGENT, place, settings, async (held, ctx) => {
			assert.equal(held.change, undefined);
			assert.equal(held.reset, undefined);
			await held.count!({ period: 0, compactions: 1 }, ctx);
		});
		assert.ok(!(await n.granted(AGENT, place, settings)).includes("edit"));
		await n.host.root(
			async (ctx) => {
				const held = await ctx.get(Workspace, { workspace: place });
				if (held.hideThing) await refused(held.hideThing({ thing: settings, shown: false }, ctx));
			},
			context,
			{ principal: AGENT },
		);
	});
});

describe("the tally", () => {
	it("adds up what agents count, and a person starts it anew", async () => {
		await n.holding(AGENT, place, settings, async (held, ctx) => {
			await held.count!({ period: 0, compactions: 1, tokens: 300_000, spent: 0.25 }, ctx);
			await held.count!({ period: 0, wentOn: 1, saved: 1.5 }, ctx);
			await held.count!({ period: 0, compactions: 1, tokens: 200_000, spent: 0.25, searches: 2 }, ctx);
			const { since, ...sum } = held.tally!.value;
			assert.ok(since > 0);
			const expected = { compactions: 2, tokens: 500_000, spent: 0.5, wentOn: 1, saved: 1.5, searches: 2 };
			assert.deepEqual(sum, { ...expected, failed: 0, period: 0 });
		});
		const diego = await n.person("Diego", place);
		await n.holding(diego, place, settings, async (held, ctx) => {
			await held.reset!({}, ctx);
			assert.deepEqual(held.tally!.value, { ...NO_TALLY, period: 1 });
			assert.equal(held.count, undefined);
		});
		await n.holding(AGENT, place, settings, async (held, ctx) => {
			// A conversation compacted before the reset goes on.
			await held.count!({ period: 0, wentOn: 1, saved: 1.5 }, ctx);
			assert.deepEqual(held.tally!.value, { ...NO_TALLY, period: 1 });
			await held.count!({ period: 1, compactions: 1 }, ctx);
			assert.equal(held.tally!.value.compactions, 1);
		});
	});
});
