// What the settings' page test does in the test's own process: finds the settings, changes them as someone else would,
// and stands in for an ntfy server.
import { once } from "node:events";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { BACKGROUND_CONTEXT as context, type IdOf, idOf, until, type WorkspaceId } from "@earendil-works/pi-roam/v1";
import { OneThing, Things } from "@earendil-works/pi-roam/v1/server";
import { caseServer, within } from "@earendil-works/pi-roam/v1/testing";
import { type SettingsChange, SettingsKind } from "../contract.ts";

export type Where = { readonly workspace: WorkspaceId; readonly thing: IdOf<typeof SettingsKind> };

/** Where the settings made with the plugin are. */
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

export async function changeSettings(where: Where, change: SettingsChange): Promise<void> {
	await caseServer().host.root(
		async (ctx) => (await ctx.get(SettingsKind.contract, where)).change!(change, ctx),
		context,
	);
}

let ntfy: Server | undefined;
let status = 200;

/** Starts the stand-in; answers the address of a topic on it. */
export async function startNtfy(): Promise<string> {
	ntfy = createServer((request, response) => {
		request.resume();
		response.writeHead(status).end("{}");
	}).listen(0, "127.0.0.1");
	await once(ntfy, "listening");
	return `http://127.0.0.1:${(ntfy.address() as AddressInfo).port}/pi-test`;
}

/** What it answers from now on. */
export async function ntfyAnswers(next: number): Promise<void> {
	status = next;
}

export async function stopNtfy(): Promise<void> {
	ntfy?.close();
	ntfy?.closeAllConnections();
}
