// Picks a subagent's models from those the session may use: the strongest on the asking agent's own provider, or the
// strongest of the other model family, so that the second opinion is an independent one.

import { CROSS_PROVIDER_PREFERENCES, PROVIDER_MODEL_PREFERENCES } from "./model-preferences.ts";
import type { AvailableModel, CurrentModel, PickModels } from "./subagent.ts";

/** The strongest first, those on the asking agent's provider before the others. */
export const strongestHere: PickModels = (models, current) => {
	const here = models.filter(({ provider }) => provider === current?.provider);
	return inOrder([here.filter(reasons), here, models.filter(reasons), models]);
};

/** The strongest first: the other family on another provider, then another provider, then the other family here. */
export const strongestElsewhere: PickModels = (models, current) => {
	const mine = current && (models.find((each) => same(each, current)) ?? unlisted(current));
	const otherFamily = models.filter((each) => mine !== undefined && opposite(mine, each));
	const elsewhere = (each: AvailableModel) => each.provider !== current?.provider;
	return inOrder(
		[otherFamily.filter(elsewhere), models.filter(elsewhere), otherFamily, models].flatMap((group) => [
			group.filter(reasons),
			group,
		]),
	);
};

const reasons = ({ reasoning }: AvailableModel) => reasoning;
const same = (a: CurrentModel, b: CurrentModel) => a.provider === b.provider && a.model === b.model;
const unlisted = ({ provider, model }: CurrentModel): AvailableModel => ({
	provider,
	providerType: "",
	model,
	name: "",
	reasoning: true,
	contextWindow: 0,
});

function opposite(a: AvailableModel, b: AvailableModel): boolean {
	const [mine, other] = [family(a), family(b)];
	return mine !== undefined && other !== undefined && mine !== other;
}

function family({ providerType, model, name }: AvailableModel): "anthropic" | "openai" | undefined {
	const text = `${providerType} ${model} ${name}`.toLowerCase();
	if (/\b(anthropic|claude|opus|sonnet|haiku|fable)\b/.test(text)) return "anthropic";
	if (/\b(openai|codex|chatgpt|gpt[-_. ]?\d|o[1345](?:\b|-|_))/.test(text)) return "openai";
	return undefined;
}

/** Each model once, by the first group that has it; within a group, the strongest first. */
function inOrder(groups: readonly (readonly AvailableModel[])[]): AvailableModel[] {
	return [...new Set(groups.flatMap(strongestFirst))];
}

function strongestFirst(group: readonly AvailableModel[]): AvailableModel[] {
	const types = new Set(group.map(({ providerType }) => providerType));
	const [only] = types;
	const preferences =
		types.size === 1 && only !== undefined
			? (PROVIDER_MODEL_PREFERENCES[only] ?? CROSS_PROVIDER_PREFERENCES)
			: CROSS_PROVIDER_PREFERENCES;
	const place = (each: AvailableModel) => {
		const at = preferences.findIndex((pattern) => matches(each, pattern));
		return at === -1 ? preferences.length : at;
	};
	return group
		.map((each) => ({ each, place: place(each), score: score(each) }))
		.sort((a, b) => a.place - b.place || b.score - a.score)
		.map(({ each }) => each);
}

function matches({ model, name }: AvailableModel, pattern: string): boolean {
	const wanted = pattern.toLowerCase();
	return (wanted.endsWith(" ") ? `${model} ` : `${model} ${name}`).toLowerCase().includes(wanted);
}

/** How strong a model no list names looks from its name: its version, then its tier, then its context. */
function score({ model, name, contextWindow }: AvailableModel): number {
	const text = `${model} ${name}`.toLowerCase();
	// Numbers of one or two digits: longer ones are dates.
	const versions = [...text.matchAll(/(?<!\d)\d{1,2}(?:[._-]\d{1,2})*(?!\d)/g)].map(([version]) => {
		const [major = 0, minor = 0] = version.split(/[._-]/).map(Number);
		return major * 100 + minor;
	});
	const tier = /\b(opus|pro|ultra|max)\b/.test(text)
		? 2
		: /\b(mini|nano|haiku|flash|spark|lite|small|fast|instant)\b/.test(text)
			? 0
			: 1;
	return Math.max(0, ...versions) * 10 + tier + Math.min(contextWindow, 1_000_000) / 1_000_001;
}
