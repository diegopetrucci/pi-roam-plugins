// Which notification a person clicked on this Mac: the app that showed it (`mac-app.ts`) leaves its session's id in a
// file, and the page that shows Pi in the Pi Roam app moves to that session (`open-clicked.tsx`).
import { randomUUID } from "node:crypto";
import { watch } from "node:fs";
import { mkdir, readFile, rm, stat } from "node:fs/promises";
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

/** The session named in `file`, which goes; none in one left too long ago, or that names none. */
async function clickIn(file: string): Promise<WorkspaceId | undefined> {
	try {
		const { mtimeMs } = await stat(file);
		const text = await readFile(file, "utf8");
		await rm(file);
		const fresh = Date.now() - mtimeMs < CLICK_MS;
		return fresh && checkValue(WorkspaceId, text) === undefined ? (text as WorkspaceId) : undefined;
	} catch (error) {
		if ((error as NodeJS.ErrnoException).code === "ENOENT") return undefined;
		throw error;
	}
}

export function serveClicks(host: FacetHost<PiRoamPrincipal>): void {
	// It keeps a click until a page takes it: the click may be what opens the app, and the page asks later.
	host.serve(Clicks, (_params, self) => {
		const click = self.writable<Click | null>(null);
		const things = self.get(Things, {});
		const runtime = self.registry(ServerRuntime);
		self.onLive(async (ctx) => {
			const folder = appFolder(runtime.value.cacheDir);
			const read = async () => {
				const session = await clickIn(join(folder, CLICKED));
				if (session === undefined) return;
				// None: archived or removed. The app has come forward, which is all there is to do.
				if ((await things.factsOf({ rows: [session] }, ctx))[0] === undefined) return;
				const now = { id: randomUUID(), session };
				click.set(now);
				await sleep(CLICK_MS, ctx);
				if (click.value === now) click.set(null);
			};
			const readOrReport = () =>
				read().catch((error: unknown) => {
					if (ctx.abortSignal?.aborted !== true) reportError("notify: a click wasn't followed", error, ctx);
				});
			await mkdir(folder, { recursive: true });
			const watcher = watch(folder, (_event, name) => {
				if (name === CLICKED) void readOrReport();
			});
			watcher.on("error", (error) => reportError("notify: clicks aren't followed", error, ctx));
			try {
				// Once more a little later: macOS starts to watch only after `watch` returned.
				void readOrReport();
				await sleep(1_000, ctx);
				void readOrReport();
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
				return true;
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
