// `gn`, the command of gnosis, on the machine and in the folder the agent works in.
import { type Context, invalid } from "@earendil-works/pi-roam/v1";
import type { ExecutionEnv } from "@earendil-works/pi-roam/v1/worker";

export const HOMEPAGE = "https://github.com/skorokithakis/gnosis";
const MAX_OUTPUT = 48 * 1024;
const MAX_ERRORS = 2_000;
const TIMEOUT_SECONDS = 30;

/** The folder `gn` keeps the working folder's entries in, `.gnosis` in it. */
export type Project = {
	readonly root: string;
	/** `linked`: `.gnosis` or its file is a link, which could lead to another project's entries. They aren't used. */
	readonly entries: "none" | "linked" | "there";
};

/** Finds it as `gn` does: the nearest folder upwards with one of these in it, else the working folder. */
export async function projectOf(env: ExecutionEnv, context: Context): Promise<Project> {
	const folders = await foldersUp(env, context);
	for (const root of folders) {
		const [gnosis, git, jj] = await Promise.all(
			[".gnosis", ".git", ".jj"].map((name) => kindOf(env, [root, name], context)),
		);
		if (gnosis !== undefined) {
			const file = await kindOf(env, [root, ".gnosis", "entries.jsonl"], context);
			return { root, entries: gnosis === "symlink" || file === "symlink" ? "linked" : "there" };
		}
		if (git !== undefined || jj !== undefined) return { root, entries: "none" };
	}
	return { root: folders[0] ?? env.cwd, entries: "none" };
}

/** The working folder and every folder above it. */
async function foldersUp(env: ExecutionEnv, context: Context): Promise<string[]> {
	const start = await env.absolutePath(".", context);
	if (!start.ok) return [];
	const folders = [start.value];
	for (;;) {
		const parent = await env.joinPath([folders.at(-1)!, ".."], context);
		if (!parent.ok || parent.value === folders.at(-1)) return folders;
		folders.push(parent.value);
	}
}

/** What is at the path, a link not followed; `undefined`: nothing. */
async function kindOf(env: ExecutionEnv, parts: string[], context: Context) {
	const path = await env.joinPath(parts, context);
	const info = path.ok ? await env.fileInfo(path.value, context) : path;
	return info.ok ? info.value.kind : undefined;
}
/** Whether `gn` is there and is gnosis: Chromium's build tool has the same name. */
export async function hasGn(env: ExecutionEnv, context: Context): Promise<boolean> {
	const said = await run(env, ["help", "plan"], 5, context);
	return "exitCode" in said && said.exitCode === 0 && /\bgnosis\b/.test(said.output);
}

/**
 * `text` as an argument that `gn` can't take for one of its options: it compares whole arguments with `--author` and the
 * like, knows no `--`, and drops the space.
 */
export const asText = (text: string) => `${text} `;

/** What `gn` with `args` says, `note` what it warns of. Without a shell, so that nothing in `args` is read as a command. */
export async function gn(env: ExecutionEnv, args: readonly string[], context: Context) {
	const said = await run(env, args, TIMEOUT_SECONDS, context);
	if ("failure" in said)
		throw invalid(
			"args",
			`\`gn\` can't be run on this machine (${said.failure}). If it isn't installed, a person can install it: ${HOMEPAGE}`,
		);
	if (said.exitCode !== 0) throw invalid("args", said.errors.trim() || `\`gn\` failed (exit code ${said.exitCode})`);
	return { output: said.output, truncated: said.truncated, note: said.errors.trim() };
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
				if (stream === "stderr") errors = (errors + text).slice(0, MAX_ERRORS + 1);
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
		errors: errors.length > MAX_ERRORS ? `${errors.slice(0, MAX_ERRORS)}…` : errors,
		truncated: output.length > MAX_OUTPUT,
	};
}
