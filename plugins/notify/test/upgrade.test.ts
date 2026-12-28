// The settings saved by version 0.1.1 of the plugin, before a notification had the agent's answer.
import assert from "node:assert/strict";
import { cpSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { it } from "node:test";
import { fileURLToPath } from "node:url";
import { type Ctx, BACKGROUND_CONTEXT as context, idOf, type PiRoamPrincipal, until } from "@earendil-works/pi-roam/v1";
import { OneThing, Things } from "@earendil-works/pi-roam/v1/server";
import { testServer, within } from "@earendil-works/pi-roam/v1/testing";
import { type Settings, type SettingsChange, SettingsKind } from "../contract.ts";

const ROOT = fileURLToPath(new URL("../", import.meta.url));

/** The plugin as it was, in `folder`: its settings had no `answer`. */
function oldPlugin(folder: string) {
	cpSync(ROOT, folder, {
		recursive: true,
		filter: (from) => !/node_modules|\/test($|\/)/.test(from.slice(ROOT.length - 1)),
	});
	const edit = (file: string, ...edits: [from: RegExp, to: string][]) => {
		const path = join(folder, file);
		let text = readFileSync(path, "utf8");
		for (const [from, to] of edits) {
			assert.match(text, from);
			text = text.replace(from, to);
		}
		writeFileSync(path, text);
	};
	edit(
		"contract.ts",
		[/\tanswer: bool\(\),\n/, ""],
		[/, answer: true/, ""],
		[/\tanswer: opt\(FIELDS\.answer\),\n/, ""],
		[/version: 2/, "version: 1"],
	);
	edit("store.ts", [/version: 2/, "version: 1"], [/\tmigrate: .*\n/, ""], [/version: 2/, "version: 1"]);
}

async function upgraded(change: SettingsChange): Promise<Settings> {
	const base = mkdtempSync(join(tmpdir(), "notify-upgrade-"));
	symlinkSync(join(ROOT, "../../node_modules"), join(base, "node_modules"));
	const folder = join(base, "notify");
	oldPlugin(folder);
	const t = await testServer({ plugins: [folder] }, context);
	const asServer = <T>(fn: (ctx: Ctx<PiRoamPrincipal>) => Promise<T>) => t.host.root(fn, context);
	/** The settings, held by the contract the plugin in `folder` has now. */
	const settings = async (ctx: Ctx<PiRoamPrincipal>, Kind: typeof SettingsKind) => {
		const { thing } = await ctx.get(OneThing, { kind: Kind.name });
		const made = await until(thing, (id) => id !== "", within("the settings", ctx));
		const workspace = await (await ctx.get(Things, {})).pi({}, ctx);
		return ctx.get(Kind.contract, { workspace, thing: idOf(Kind, { kind: Kind.name, thing: made })! });
	};
	try {
		const old = await import(join(folder, "contract.ts"));
		await asServer(async (ctx) => {
			const held = await settings(ctx, old.SettingsKind);
			await held.change!(change, ctx);
			assert.ok(!("answer" in (await until(held.settings!, () => true, ctx))));
		});
		cpSync(ROOT, folder, { recursive: true, filter: (from) => /(contract|store)\.ts$|\/$|notify$/.test(from) });
		const applied = await t.apply(context);
		assert.doesNotMatch(JSON.stringify(applied), /"failed":\[\{/, "it loads");
		return await asServer(async (ctx) =>
			until((await settings(ctx, SettingsKind)).settings!, () => true, within("the migrated settings", ctx)),
		);
	} finally {
		await t.close(context);
		rmSync(base, { recursive: true, force: true });
	}
}

it("turns the answers on and keeps the rest, also with an ntfy topic", async () => {
	const ntfy = "https://ntfy.example/mine";
	assert.deepEqual(await upgraded({ desktop: false, ntfy }), { desktop: false, sound: false, ntfy, answer: true });
});
