// `gn`, the command of gnosis, on the machine and in the folder the agent works in.
import { type Context, invalid } from "@earendil-works/pi-roam/v1";
import type { ExecutionEnv } from "@earendil-works/pi-roam/v1/worker";

export const HOMEPAGE = "https://github.com/skorokithakis/gnosis";
const MAX_OUTPUT = 48 * 1024;
const TIMEOUT_SECONDS = 30;

/** The folder `gn` keeps the entries of the working folder in, `.gnosis` in it, and whether that exists. */
export type Project = { readonly root: string; readonly hasEntries: boolean };

/** Finds it as `gn` does: the nearest folder upwards with one of these in it, else the working folder. */
export async function projectOf(env: ExecutionEnv, context: Context): Promise<Project> {
	const folders = await foldersUp(env, ".", context);
	for (const root of folders) {
		const [gnosis, git, jj] = await Promise.all(
			[".gnosis", ".git", ".jj"].map((name) => existsIn(env, root, name, context)),
		);
		if (gnosis || git || jj) return { root, hasEntries: gnosis === true };
	}
	return { root: folders[0] ?? env.cwd, hasEntries: false };
}

/** `folder` and every folder above it. */
export async function foldersUp(env: ExecutionEnv, folder: string, context: Context): Promise<string[]> {
	const start = await env.absolutePath(folder, context);
	if (!start.ok) return [];
	const folders = [start.value];
	for (;;) {
		const parent = await env.joinPath([folders.at(-1)!, ".."], context);
		if (!parent.ok || parent.value === folders.at(-1)) return folders;
		folders.push(parent.value);
	}
}

async function existsIn(env: ExecutionEnv, folder: string, name: string, context: Context): Promise<boolean> {
	const path = await env.joinPath([folder, name], context);
	if (!path.ok) return false;
	const exists = await env.exists(path.value, context);
	return exists.ok && exists.value;
}

/** Whether `gn` is there and is gnosis: Chromium's build tool has the same name. */
export async function hasGn(env: ExecutionEnv, context: Context): Promise<boolean> {
	const said = await run(env, ["help", "plan"], 5, context);
	return "exitCode" in said && said.exitCode === 0 && /\bgnosis\b/.test(said.output);
}

/** What `gn` with `args` says. Without a shell, so that nothing in `args` is read as a command. */
export async function gn(env: ExecutionEnv, args: readonly string[], context: Context) {
	const said = await run(env, args, TIMEOUT_SECONDS, context);
	if ("failure" in said)
		throw invalid(
			"args",
			`\`gn\` can't be run on this machine (${said.failure}). If it isn't installed, a person can install it: ${HOMEPAGE}`,
		);
	if (said.exitCode !== 0) throw invalid("args", said.errors.trim() || `\`gn\` failed (exit code ${said.exitCode})`);
	return { output: said.output, truncated: said.truncated };
}

async function run(env: ExecutionEnv, args: readonly string[], timeout: number, context: Context) {
	let output = "";
	let errors = "";
	const result = await env.exec(
		["gn", ...args],
		{
			env: { NO_COLOR: "1" },
			timeout,
			onOutput: (text, _context, { stream }) => {
				if (stream === "stderr") errors = (errors + text).slice(0, 2_000);
				// One character more than is kept shows that there was more.
				else output = (output + text).slice(0, MAX_OUTPUT + 1);
			},
		},
		context,
	);
	if (!result.ok) {
		context.abortSignal?.throwIfAborted();
		return { failure: result.error.message };
	}
	return {
		exitCode: result.value.exitCode,
		output: output.slice(0, MAX_OUTPUT),
		errors,
		truncated: output.length > MAX_OUTPUT,
	};
}
