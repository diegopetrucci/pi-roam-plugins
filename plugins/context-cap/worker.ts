// The cap in a session: a threshold of its own, for Durable, which compacts, per model with a larger window. Durable
// reads it before each request, so it applies to every conversation of the session, subagents' too.
import {
	BACKGROUND_CONTEXT,
	contribute,
	defineFacet,
	reportError,
	withCancel,
	withTicks,
} from "@earendil-works/pi-roam/v1";
import { type ModelInfo, ModelProvider, type ProviderId } from "@earendil-works/pi-roam/v1/providers";
import {
	againWhen,
	HarnessSettings,
	type InterfaceHeld,
	thingHarness,
} from "@earendil-works/pi-roam/v1/worker/harness";
import { cappedAt, type Windows } from "./compaction.ts";
import { type Cap, CapKind } from "./contract.ts";
import { contextCapPlugin } from "./plugin.ts";

type Held = InterfaceHeld<typeof ModelProvider>;

/** A model provider whose models are followed: `known` settles once they are in, or can't be. */
type Followed = { readonly ref: Held["ref"]; readonly known: Promise<void>; readonly stop: () => void };

const limitOf = ({ enabled, limit }: Cap) => (enabled ? limit : undefined);

export default defineFacet((host) =>
	contribute(host, contextCapPlugin.id("cap"), (self) => {
		const limit = self.writable<number | undefined>(undefined);
		const windows = self.writable<Windows>({});
		self.contribute(
			HarnessSettings,
			self.derive([limit, windows], ([at, all]) => (at === undefined ? {} : cappedAt(at, all))),
		);

		thingHarness(self, CapKind, (things) => {
			const cap = withTicks(things.at(-1)?.ref, "read")?.cap;
			limit.set(cap === undefined ? undefined : limitOf(cap.value));
			return cap === undefined ? {} : { again: againWhen([cap], limitOf) };
		});

		const followed = new Map<ProviderId, Followed>();
		const models = new Map<ProviderId, readonly ModelInfo[]>();
		const publish = () =>
			windows.set(
				Object.fromEntries(
					[...models].flatMap(([provider, list]) =>
						list.map(({ model, contextWindow }) => [`${provider}/${model}`, contextWindow]),
					),
				),
			);
		const follow = ({ thing, ref }: Held): Followed => {
			const { context, cancel } = withCancel(BACKGROUND_CONTEXT);
			const ended = () => context.abortSignal?.aborted === true;
			const seen = ({ rows }: { readonly rows: readonly ModelInfo[] }) => {
				if (ended()) return;
				models.set(thing, rows);
				publish();
			};
			const start = async () => {
				const watch = await ref.models.watch(context);
				if (ended()) return;
				seen(watch.value);
				watch.start(async (call) => {
					if (call.kind === "value") seen(call.value);
				});
			};
			const known = start().catch((error: unknown) => {
				// The provider went, or the session lost it: there is nothing to cap.
				if (!ended() && ref.state.value.kind === "live")
					reportError("context-cap: reading a model provider's models", error, BACKGROUND_CONTEXT);
			});
			return { ref, known, stop: () => cancel() };
		};
		const forget = (thing: ProviderId) => {
			followed.get(thing)?.stop();
			followed.delete(thing);
			models.delete(thing);
		};
		self.open(
			async () => followed,
			() => {
				for (const { stop } of followed.values()) stop();
			},
		);

		thingHarness(self, ModelProvider, (things) => {
			const now = new Map(things.map((held) => [held.thing, held]));
			for (const [thing, { ref }] of followed) if (now.get(thing)?.ref !== ref) forget(thing);
			for (const [thing, held] of now) if (!followed.has(thing)) followed.set(thing, follow(held));
			publish();
			return {
				// The first request of a session waits for it, so a long conversation is compacted before that one too.
				ready: async () => {
					await Promise.all([...followed.values()].map(({ known }) => known));
				},
			};
		});
	}),
);
