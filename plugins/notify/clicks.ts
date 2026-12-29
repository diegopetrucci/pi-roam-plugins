// Which notification a person clicked on this Mac: the app that showed it (`mac-app.ts`) leaves its session's id in a
// file, and the page that shows Pi in the Pi Roam app moves to that session (`open-clicked.tsx`).
import { randomUUID } from "node:crypto";
import { watch } from "node:fs";
import { mkdir, readFile, rename, rm, stat } from "node:fs/promises";
import { join } from "node:path";
import {
	bool,
	checkValue,
	type FacetHost,
	method,
	nul,
	type PiRoamPrincipal,
	reportError,
	sleep,
	union,
	untilAborted,
	WorkspaceId,
} from "@earendil-works/pi-roam/v1";
import { admitOwner, ServerRuntime, Things } from "@earendil-works/pi-roam/v1/server";
import { Click, ClickedSession } from "./contract.ts";
import { appFolder, CLICKED } from "./mac-app.ts";
import { notifyPlugin } from "./plugin.ts";

/** How long a click counts: by then the Pi Roam app has come forward, also when it had to start. */
const CLICK_MS = 15_000;

const Clicks = notifyPlugin.local("clicks", {
	version: 1,
	params: {},
	members: { click: union([Click, nul()]), take: method(Click, bool()) },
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
	// It keeps a click until a page takes it: the click may be what opens the app, and the page asks later.
	host.serve(Clicks, (_params, self) => {
		const click = self.writable<Click | null>(null);
		/** When the click ends. */
		let until = 0;
		const things = self.get(Things, {});
		const runtime = self.registry(ServerRuntime);
		self.onLive(async (ctx) => {
			const folder = appFolder(runtime.value.cacheDir);
			const read = async () => {
				const left = await takeFrom(join(folder, CLICKED));
				if (left === undefined) return;
				// None: archived or removed. The app has come forward, which is all there is to do.
				if ((await things.factsOf({ rows: [left.session] }, ctx))[0] === undefined) return;
				until = left.until;
				click.set({ id: randomUUID(), session: left.session });
			};
			let reading = Promise.resolve();
			const readNext = () => {
				reading = reading.then(read).catch((error: unknown) => {
					if (ctx.abortSignal?.aborted !== true) reportError("notify: a click wasn't followed", error, ctx);
				});
			};
			await mkdir(folder, { recursive: true });
			const watcher = watch(folder, (_event, name) => {
				if (name === CLICKED) readNext();
			});
			watcher.on("error", (error) => reportError("notify: clicks aren't followed", error, ctx));
			try {
				readNext();
				// Once more a little later: macOS starts to watch only after `watch` returned.
				await sleep(1_000, ctx);
				readNext();
				await untilAborted(ctx);
			} finally {
				watcher.close();
			}
		});
		return {
			click: self.derive([click], ([now]) => now),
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
			return { click: clicks.click, take: (click, ctx) => clicks.take(click, ctx) };
		},
		{ admit: admitOwner },
	);
}
