// What the settings' page test does in the test's own process: finds the settings made with the plugin, and counts.
import { BACKGROUND_CONTEXT as context, type IdOf, idOf, until, type WorkspaceId } from "@earendil-works/pi-roam/v1";
import { OneThing, Things } from "@earendil-works/pi-roam/v1/server";
import { caseServer, within } from "@earendil-works/pi-roam/v1/testing";
import { type Counted, SettingsKind } from "../contract.ts";

export type Where = { readonly workspace: WorkspaceId; readonly thing: IdOf<typeof SettingsKind> };

export async function findSettings(): Promise<Where> {
	return caseServer().host.root(async (ctx) => {
		const { thing } = await ctx.get(OneThing, { kind: SettingsKind.name });
		const made = await until(thing, (id) => id !== "", within("the settings", ctx));
		return {
			workspace: await (await ctx.get(Things, {})).pi({}, ctx),
			thing: idOf(SettingsKind, { kind: SettingsKind.name, thing: made })!,
		};
	}, context);
}

export async function count(where: Where, counted: Counted): Promise<void> {
	await caseServer().host.root(
		async (ctx) => (await ctx.get(SettingsKind.contract, where)).count!(counted, ctx),
		context,
	);
}
