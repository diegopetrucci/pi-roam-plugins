// Which notification a person clicked on this Mac: the app that showed it (`mac-app.ts`) leaves its session's id in a
// file, and the page that shows Pi in the Pi Roam app moves to that session (`open-clicked.tsx`).
import { randomUUID } from "node:crypto";
import { readFile, rename, rm, stat } from "node:fs/promises";
import { join } from "node:path";
import {
	bool,
	type Context,
	checkValue,
	type FacetHost,
	method,
	nul,
	obj,
	type PiRoamPrincipal,
	sleep,
	union,
	WorkspaceId,
} from "@earendil-works/pi-roam/v1";
import { admitOwner, ServerRuntime, Things } from "@earendil-works/pi-roam/v1/server";
import { Click, ClickedSession } from "./contract.ts";
import { appFolder, CLICKED } from "./mac-app.ts";
import { notifyPlugin } from "./plugin.ts";

/** How long a click counts: by then the Pi Roam app has come forward, also when it had to start. */
const CLICK_MS = 15_000;

/** How often the file is looked for, while a page in the Pi Roam app is open. */
const LOOK_MS = 500;

const Clicks = notifyPlugin.local("clicks", {
	version: 1,
	params: {},
	members: {
		click: union([Click, nul()]),
		/** Looks whether a click was left. */
		look: method(obj({}), nul()),
		take: method(Click, bool()),
	},
});

type Left = { readonly session: WorkspaceId; readonly until: number };

/** Takes the click left in `file`; none when it names no session, or was left too long ago. One call at a time. */
async function takeFrom(file: string): Promise<Left | undefined> {
	// Moved away first: a click left meanwhile makes a file of its own, which the next call takes.
	const taken = `${file}-taken`;
	try {
		await rename(file, taken);
	} catch (error) {
		if ((error as NodeJS.ErrnoException).code === "ENOENT") return undefined;
		throw error;
	}
	const { mtimeMs } = await stat(taken);
	const text = await readFile(taken, "utf8");
	await rm(taken);
	const until = mtimeMs + CLICK_MS;
	// One from the future is there after the clock was set back. A file's time may be a little ahead of the clock's.
	if (Date.now() > until || mtimeMs > Date.now() + 1_000) return undefined;
	return checkValue(WorkspaceId, text) === undefined ? { session: text as WorkspaceId, until } : undefined;
}

export function serveClicks(host: FacetHost<PiRoamPrincipal>): void {
	host.serve(Clicks, (_params, self) => {
		const click = self.writable<Click | null>(null);
		/** When the click ends. */
		let until = 0;
		const things = self.get(Things, {});
		const runtime = self.registry(ServerRuntime);
		const look = async (ctx: Context): Promise<null> => {
			const left = await takeFrom(join(appFolder(runtime.value.cacheDir), CLICKED));
			// No facts: archived or removed. The app has come forward, which is all there is to do.
			if (left !== undefined && (await things.factsOf({ rows: [left.session] }, ctx))[0] !== undefined) {
				until = left.until;
				click.set({ id: randomUUID(), session: left.session });
			}
			return null;
		};
		let looked: Promise<unknown> = Promise.resolve();
		return {
			click: self.derive([click], ([now]) => now),
			look: (_args, ctx) => {
				// One after the other, so that the last click stays the last.
				const next = looked.then(() => look(ctx));
				looked = next.catch(() => {});
				return next;
			},
			take: async ({ id }) => {
				if (click.value?.id !== id) return false;
				click.set(null);
				return Date.now() <= until;
			},
		};
	});
	host.serve(
		ClickedSession,
		(_params, _principal, _admitted, self) => {
			const clicks = self.get(Clicks, {});
			// Looked for, not watched: macOS may miss what changes just after a watch began, and a click is rare. The file
			// waits for a page: the click may be what opens the app.
			self.onLive(async (ctx) => {
				for (;;) {
					await clicks.look({}, ctx);
					await sleep(LOOK_MS, ctx);
				}
			});
			return { click: clicks.click, take: (click, ctx) => clicks.take(click, ctx) };
		},
		{ admit: admitOwner },
	);
}
