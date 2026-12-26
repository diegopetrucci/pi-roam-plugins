// The read-only tools of a subagent that may change nothing, beside `read`: Pi Roam's own way to search files or read git is `bash`, which can
// change anything.
import { posix } from "node:path";
import { bool, type Context, described, int, invalid, obj, opt, str } from "@earendil-works/pi-roam/v1";
import type { ExecutionEnv } from "@earendil-works/pi-roam/v1/worker";
import { answered, type CodeModeTool, defineTool } from "@earendil-works/pi-roam/v1/worker/harness";
import { createReadOnlyBash } from "./read-only-bash.ts";

const MAX_OUTPUT = 48 * 1024;
const MAX_FILES = 1_000;
const TIMEOUT_SECONDS = 60;
/** No pager, prompt or colour: nobody watches. */
const QUIET_ENV = {
	GH_PAGER: "cat",
	GH_PROMPT_DISABLED: "1",
	GIT_PAGER: "cat",
	GIT_TERMINAL_PROMPT: "0",
	NO_COLOR: "1",
	PAGER: "cat",
};

const Output = obj({ output: str(), exitCode: int(), truncated: bool() });

/** `search`, `files` and `run` in `namespace`; `title` names who a refusal is from. */
export function inspectTools(namespace: string, title: string): CodeModeTool[] {
	return [searchTool(namespace), filesTool(namespace), runTool(namespace, title)];
}

function searchTool(namespace: string) {
	return defineTool({
		name: `${namespace}__search`,
		description:
			"Searches file contents below a folder (`rg`, else `grep`): `output` has a `path:line:text` per match, " +
			"and is empty for none.",
		parameters: obj({
			pattern: described(str({ min: 1 }), "A regular expression, or plain text with `literal`."),
			path: opt(described(str({ min: 1 }), "A folder or file; left out: the working folder.")),
			glob: opt(described(str({ min: 1 }), "Only files whose name matches, such as `*.ts`.")),
			literal: opt(bool()),
			ignoreCase: opt(bool()),
		}),
		structuredOutputSchema: Output,
		replay: "safe",
		execute: async ({ pattern, path = ".", glob, literal, ignoreCase }, api, context) => {
			const env = shell(api.env);
			const flags = [...(literal ? ["-F"] : []), ...(ignoreCase ? ["-i"] : [])];
			const rg = ["rg", "--no-config", "-nH", "--no-heading", "--color=never", "--hidden", "--glob=!.git", ...flags];
			const found = await capture(
				env,
				[...rg, ...(glob === undefined ? [] : [`--glob=${glob}`]), "-e", pattern, "--", path],
				context,
			);
			if (found !== undefined) return answered(checked(found));
			// `-P` reads patterns as `rg` does (`\d`). Where grep lacks it (macOS), `-E` does too.
			const grep = (kind: string) =>
				capture(
					env,
					[
						...["grep", "-rnHI", "--exclude-dir=.git", "--exclude-dir=node_modules", kind],
						...(ignoreCase ? ["-i"] : []),
						...(glob === undefined ? [] : [`--include=${glob}`]),
						...["-e", pattern, "--", path],
					],
					context,
				);
			let fallback = await grep(literal ? "-F" : "-P");
			if (fallback !== undefined && fallback.exitCode > 1 && !literal) fallback = await grep("-E");
			if (fallback === undefined) throw invalid("args", "neither rg nor grep is installed on this machine");
			return answered(checked(fallback));
		},
	});
}

/** `result` of a search: exit code 1 is no match, a higher one a failure. */
function checked(result: { output: string; exitCode: number; truncated: boolean }) {
	if (result.exitCode > 1) throw invalid("args", `the search failed: ${result.output.slice(0, 2_000)}`);
	return result;
}

function filesTool(namespace: string) {
	return defineTool({
		name: `${namespace}__files`,
		description:
			"Lists the files and folders below a folder, without what git ignores: a folder ends with `/`. At most " +
			`${MAX_FILES.toLocaleString("en")}; \`truncated\` says that there are more.`,
		parameters: obj({
			path: opt(described(str({ min: 1 }), "The folder; left out: the working folder.")),
			glob: opt(described(str({ min: 1 }), "Only paths that match, such as `*.ts` (at any depth) or `src/**`.")),
		}),
		structuredOutputSchema: obj({ output: str(), truncated: bool() }),
		replay: "safe",
		execute: async ({ path = ".", glob }, api, context) => {
			const env = shell(api.env);
			const listed = await env.listFiles?.(path, { exclude: ["node_modules"] }, context);
			if (listed === undefined) throw invalid("args", "this machine can't list files: use search");
			if (!listed.ok) throw invalid("args", listed.error.message);
			const wanted = glob === undefined || glob.includes("/") ? glob : `**/${glob}`;
			const paths = listed.value.entries
				.filter((entry) => wanted === undefined || posix.matchesGlob(entry.path, wanted))
				.map((entry) => (entry.kind === "directory" ? `${entry.path}/` : entry.path));
			return answered({
				output: paths.slice(0, MAX_FILES).join("\n"),
				truncated: listed.value.truncated || paths.length > MAX_FILES,
			});
		},
	});
}

function runTool(namespace: string, title: string) {
	const guard = createReadOnlyBash(title);
	return defineTool({
		name: `${namespace}__run`,
		description:
			"Runs one read-only `git`, `gh` or `pwd` command in the working folder, such as `git diff main` or " +
			"`gh pr view 12`. No pipes, redirections or other programs.",
		parameters: obj({ command: str({ min: 1 }) }),
		structuredOutputSchema: Output,
		replay: "safe",
		execute: async ({ command }, api, context) => {
			const blocked = guard.getBlockedBashReason(command);
			if (blocked !== undefined) throw invalid("args", blocked);
			const env = shell(api.env);
			const words = guard.tokenizeSegment(command);
			// Run without a shell, so that only the guard's reading of the command counts.
			const argv = words[0] === "git" ? guard.tokenizeSegment(guard.buildSafeGitCommand(words)) : words;
			// For `gh` too: it runs git to find the repository.
			const result = await capture(env, argv, context, await noPrograms(env, context));
			if (result === undefined) throw invalid("args", `${words[0]} is not installed on this machine`);
			return answered(result);
		},
	});
}

/** The settings that name a program git may run while it reads. */
const NAMES_A_PROGRAM =
	/^(filter\..+\.(clean|smudge|process)|diff\.(external|.+\.(command|textconv))|merge\..+\.driver|gpg\.(.+\.)?(program|defaultkeycommand)|core\.(alternaterefscommand|askpass|editor|fsmonitor|gitproxy|pager|sshcommand)|credential\.(.+\.)?helper|pager\..+|alias\.whatchanged(\.command)?)$/is;

/**
 * The environment that empties each such setting git has here, wherever it is set. The guard refuses the flags known to
 * run one; this holds for those it doesn't know. By environment, since `-c` can't name a setting with a `=` in it.
 */
async function noPrograms(env: ExecutionEnv, context: Context): Promise<Record<string, string>> {
	const listed = await capture(env, ["git", "config", "--list", "--name-only", "-z"], context);
	if (listed?.truncated) throw invalid("args", "the git configuration is too large to check");
	const names = new Set((listed?.output ?? "").split("\0").filter((name) => NAMES_A_PROGRAM.test(name)));
	const settings: [string, string][] = [["gpg.program", ""]];
	for (const name of names) {
		settings.push([name, ""]);
		// A required filter that does nothing would fail the command.
		if (/^filter\./i.test(name)) settings.push([name.replace(/[^.]+$/, "required"), "false"]);
	}
	return Object.fromEntries([
		// What an outer `git -c` passed on, which would win over the settings below.
		["GIT_CONFIG_PARAMETERS", ""],
		["GIT_CONFIG_COUNT", String(settings.length)],
		// Reading an object a partial clone lacks would fetch it.
		["GIT_NO_LAZY_FETCH", "1"],
		...settings.flatMap(([name, value], at) => [
			[`GIT_CONFIG_KEY_${at}`, name],
			[`GIT_CONFIG_VALUE_${at}`, value],
		]),
	]);
}

function shell(env: ExecutionEnv | undefined): ExecutionEnv {
	if (env === undefined) throw invalid("args", "this conversation works in no folder");
	return env;
}

/** Runs `argv` without a shell; `undefined` when the program isn't installed. */
async function capture(
	env: ExecutionEnv,
	argv: readonly string[],
	context: Context,
	variables: Record<string, string> = {},
) {
	let output = "";
	let truncated = false;
	const result = await env.exec(
		argv,
		{
			env: { ...QUIET_ENV, ...variables },
			timeout: TIMEOUT_SECONDS,
			onOutput: (text) => {
				if (output.length < MAX_OUTPUT) output += text;
				else truncated = true;
			},
		},
		context,
	);
	if (!result.ok) {
		context.abortSignal?.throwIfAborted();
		if (result.error.code === "spawn_error") return undefined;
		throw invalid("args", `${argv[0]}: ${result.error.message}`);
	}
	truncated ||= output.length > MAX_OUTPUT;
	return { output: output.slice(0, MAX_OUTPUT), exitCode: result.value.exitCode, truncated };
}

/** What the subagent is told of these tools. */
export const inspectNotes = (namespace: string) =>
	`You can read files with \`read\`. Scripts also have \`tools.${namespace}__search\`, \`tools.${namespace}__files\` and ` +
	`\`tools.${namespace}__run\` (read-only git and gh). You can't edit files or run other commands. Use MCP tools only to ` +
	"gather evidence, never to change something.";
