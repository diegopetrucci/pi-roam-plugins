// The schedule's tools, run by an agent on a faux model.
import assert from "node:assert/strict";
import { afterEach, beforeEach, it } from "node:test";
import { fileURLToPath } from "node:url";
import { BACKGROUND_CONTEXT as context } from "@earendil-works/pi-roam/v1";
import {
	TEST_MODEL_PROVIDER,
	type TestHarness,
	type TestServer,
	testHarness,
	testServer,
} from "@earendil-works/pi-roam/v1/testing";
import { fauxAssistantMessage, fauxText, fauxToolCall } from "@earendil-works/pi-roam/v1/worker";

const ROOT = fileURLToPath(new URL("../", import.meta.url));

let t: TestServer;
let h: TestHarness;
beforeEach(async () => {
	t = await testServer({ plugins: [ROOT, TEST_MODEL_PROVIDER] }, context);
	h = await testHarness(t, { plugins: [ROOT] }, context);
});
afterEach(async () => {
	try {
		await h?.close(context);
	} finally {
		await t?.close(context);
	}
});

it("make, change and read a schedule", async () => {
	h.respond([
		fauxAssistantMessage(
			[
				fauxToolCall("codemode", {
					code:
						'const { schedule } = await tools.scheduler__schedule__make({ name: "Morning", prompt: "Hi", ' +
						'time: "08:30", timeZone: "Europe/Rome" }); ' +
						"await tools.scheduler__schedule__change({ schedule, days: [4] }); " +
						"return await tools.scheduler__schedule__read({ schedule });",
				}),
			],
			{ stopReason: "toolUse" },
		),
		fauxAssistantMessage([fauxText("Scheduled.")]),
	]);
	assert.equal((await h.ask("Say hi on Thursdays.", context)).status, "done");
	const text = h.results()[0]!.text;
	const read = JSON.parse(text.slice(text.indexOf("{")));
	assert.deepEqual(read.plan, { prompt: "Hi", time: "08:30", days: [4], timeZone: "Europe/Rome", enabled: true });
	assert.equal(new Date(read.next).getUTCDay(), 4);
	assert.deepEqual([read.lastRun, read.lastProblem], ["", ""]);
});
