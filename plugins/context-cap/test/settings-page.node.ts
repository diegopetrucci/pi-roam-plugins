// What the settings' page test does in the test's own process: finds the cap made with the plugin.
import { BACKGROUND_CONTEXT as context, type IdOf, idOf, until, type WorkspaceId } from "@earendil-works/pi-roam/v1";
import { OneThing, Things } from "@earendil-works/pi-roam/v1/server";
import { caseServer, within } from "@earendil-works/pi-roam/v1/testing";
import { CapKind } from "../contract.ts";

export type Where = { readonly workspace: WorkspaceId; readonly thing: IdOf<typeof CapKind> };

export async function findCap(): Promise<Where> {
	return caseServer().host.root(async (ctx) => {
		const { thing } = await ctx.get(OneThing, { kind: CapKind.name });
		const made = await until(thing, (id) => id !== "", within("the cap", ctx));
		return {
			workspace: await (await ctx.get(Things, {})).pi({}, ctx),
			thing: idOf(CapKind, { kind: CapKind.name, thing: made })!,
		};
	}, context);
}
