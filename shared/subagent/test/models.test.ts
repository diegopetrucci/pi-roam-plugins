import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { strongestElsewhere, strongestHere } from "../models.ts";
import type { AvailableModel } from "../subagent.ts";

const model = (provider: string, id: string, reasoning = true): AvailableModel => ({
	provider: `${provider}-login`,
	providerType: provider,
	model: id,
	name: id,
	reasoning,
	contextWindow: 200_000,
});
const names = (models: readonly AvailableModel[]) => models.map((each) => each.model);

const OPENAI = ["gpt-4o", "gpt-5.4-mini", "gpt-6.3-astra-healthcare", "gpt-6-sol", "gpt-6.3-astra"].map((id) =>
	model("openai", id, id !== "gpt-4o"),
);
const ANTHROPIC = ["claude-haiku-5-5", "claude-opus-4-5-20251101", "claude-opus-5-6", "claude-sonnet-5-6"].map((id) =>
	model("anthropic", id),
);
const ALL = [...OPENAI, ...ANTHROPIC];
const on = ({ provider, model }: AvailableModel) => ({ provider, model });

describe("the strongest model here", () => {
	it("is the best of the asking agent's provider, then the rest of it, then the others", () => {
		const order = names(strongestHere(ALL, on(OPENAI[1]!)));
		assert.deepEqual(order.slice(0, 2), ["gpt-6.3-astra", "gpt-6-sol"]);
		assert.equal(order[4], "gpt-4o", "no reasoning: the last of the provider");
		assert.equal(order[5], "claude-opus-5-6");
		assert.equal(order.length, ALL.length);
	});

	it("is the best of all without a current model", () => {
		assert.equal(names(strongestHere(ANTHROPIC, undefined))[0], "claude-opus-5-6");
	});
});

describe("the strongest model elsewhere", () => {
	it("is of the other family, on another provider", () => {
		assert.equal(names(strongestElsewhere(ALL, on(OPENAI[4]!)))[0], "claude-opus-5-6");
		assert.equal(names(strongestElsewhere(ALL, on(ANTHROPIC[2]!)))[0], "gpt-6.3-astra");
	});

	it("is of the other family on the same provider when that is the only one", () => {
		const router = [model("openrouter", "anthropic/claude-opus-5.6"), model("openrouter", "openai/gpt-6.3-astra")];
		assert.equal(names(strongestElsewhere(router, on(router[0]!)))[0], "openai/gpt-6.3-astra");
	});

	it("is the best there is when only one family is", () => {
		assert.equal(names(strongestElsewhere(ANTHROPIC, on(ANTHROPIC[0]!)))[0], "claude-opus-5-6");
	});
});

it("ranks models no list names by version, and takes a date for none", () => {
	const unlisted = ["nova-2", "nova-3-mini", "nova-3", "nova-1-20261231"].map((id) => model("elsewhere", id));
	assert.deepEqual(names(strongestHere(unlisted, on(unlisted[0]!))), [
		"nova-3",
		"nova-3-mini",
		"nova-2",
		"nova-1-20261231",
	]);
});
