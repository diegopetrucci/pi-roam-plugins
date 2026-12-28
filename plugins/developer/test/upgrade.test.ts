import assert from "node:assert/strict";
import { cpSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { it } from "node:test";
import { fileURLToPath } from "node:url";
import { type Ctx, BACKGROUND_CONTEXT as context, type PiRoamPrincipal, until } from "@earendil-works/pi-roam/v1";
import { makeThing, makeWorkspace, Things } from "@earendil-works/pi-roam/v1/server";
import { SessionWorkspace } from "@earendil-works/pi-roam/v1/sessions";
import { owner, testServer, within } from "@earendil-works/pi-roam/v1/testing";
import { DeveloperKind } from "../contract.ts";

const ROOT = fileURLToPath(new URL("../", import.meta.url));

/** The plugin as it was with one switch, in `folder`. */
function oldPlugin(folder: string) {
	cpSync(ROOT, folder, {
		recursive: true,
		filter: (from) => !/node_modules|\/test($|\/)/.test(from.slice(ROOT.length - 1)),
	});
	const edit = (file: string, from: RegExp, to: string) => {
		const path = join(folder, file);
		const text = readFileSync(path, "utf8");
		assert.match(text, from);
		writeFileSync(path, text.replace(from, to));
	};
	edit("contract.ts", /\["implement", "write", "edit"\]/, '["implement"]');
	edit("server.ts", /\{\s*\.\.\.switchesValue\(SWITCHES\),[^}]*\}/, "switchesValue(SWITCHES)");
}

it("keeps the switches saved before write and edit had their own", async () => {
	const base = mkdtempSync(join(tmpdir(), "developer-upgrade-"));
	symlinkSync(join(ROOT, "../../node_modules"), join(base, "node_modules"));
	const folder = join(base, "developer");
	oldPlugin(folder);
	const t = await testServer({ plugins: [folder] }, context);
	const asServer = <T>(fn: (ctx: Ctx<PiRoamPrincipal>) => Promise<T>) => t.host.root(fn, context);
	try {
		const me = await owner(t, context);
		const { workspace, thing } = await asServer(async (ctx) => {
			const things = await ctx.get(Things, {});
			const by = { kind: "person", person: me.person } as const;
			const place = { workspace: await things.pi({}, ctx), name: "Work", input: {}, by };
			const { workspace } = await makeWorkspace(things, SessionWorkspace, place, ctx);
			const input = { disabled: ["implement" as const] };
			return { workspace, ...(await makeThing(things, DeveloperKind, { workspace, name: "Off", input, by }, ctx)) };
		});
		cpSync(ROOT, folder, { recursive: true, filter: (from) => /(contract|server)\.ts$|\/$|developer$/.test(from) });
		const applied = await t.apply(context);
		assert.doesNotMatch(JSON.stringify(applied), /"failed":\[\{/, "it loads");
		await asServer(async (ctx) => {
			const switches = await ctx.get(DeveloperKind.contract, { workspace, thing });
			const disabled = await until(switches.disabled!, (now) => now !== undefined, within("the switches", ctx));
			assert.deepEqual(disabled, ["implement"]);
			assert.deepEqual(await switches.switchTool!({ tool: "write", on: false }, ctx), ["implement", "write"]);
		});
	} finally {
		await t.close(context);
		rmSync(base, { recursive: true, force: true });
	}
});
