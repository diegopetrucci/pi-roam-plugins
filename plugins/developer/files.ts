// The developer's `write` and `edit`: the session's own, for files inside the working folder only.
import { type Context, invalid, obj, str } from "@earendil-works/pi-roam/v1";
import { CodingToolsKind } from "@earendil-works/pi-roam/v1/tools";
import {
	createCodingTools,
	type ExecutionEnv,
	type ToolExecutionResult,
	type ToolRegistration,
} from "@earendil-works/pi-roam/v1/worker";
import type { CodeModeTool } from "@earendil-works/pi-roam/v1/worker/harness";

export function fileTools(namespace: string): CodeModeTool[] {
	return [insideFolder(namespace, "write"), insideFolder(namespace, "edit")];
}

function insideFolder(namespace: string, name: "write" | "edit"): CodeModeTool {
	const tool = createCodingTools().tools!.find((each) => each.name === name) as ToolRegistration;
	return {
		...tool,
		name: `${namespace}__${name}`,
		description: `${tool.description} Only inside the working folder.`,
		structuredOutputSchema: obj({ output: str() }),
		execute: async (args, api, context) => {
			// The session's own, so that switching it off there holds here too. Not another plugin's of that name, which
			// could write in a way that `limited` doesn't see.
			const coding = api.registry.extension(CodingToolsKind.name)?.tools;
			const own = coding?.find((each) => each.name === name) as ToolRegistration | undefined;
			if (own === undefined) throw invalid("args", `${name} is switched off here`);
			if (api.env === undefined) throw invalid("args", "this conversation works in no folder");
			// Cast: these two answer when done, or throw.
			const result = (await own.execute(
				args,
				replacing(api, "env", limited(api.env)),
				context,
			)) as ToolExecutionResult;
			const output = (result.output ?? []).map((part) => (part.type === "text" ? part.text : "")).join("\n");
			return { ...result, isError: false, structuredOutput: { output } };
		},
	};
}

/** `env`, writing no file outside its folder. Checked here, since `edit` also finds files whose names differ a little. */
function limited(env: ExecutionEnv): ExecutionEnv {
	return replacing(env, "writeFile", async (path, content, context) => {
		const problem = await whyNot(path, env, context);
		// Thrown, not answered: `edit` would keep only the error's code.
		if (problem !== undefined) throw invalid("args", `${path}: ${problem}`);
		return env.writeFile(path, content, context);
	});
}

/** Why the file at `path` can't be written; `undefined` when it is inside the working folder, links followed. */
async function whyNot(path: string, env: ExecutionEnv, context: Context) {
	const folder = await env.canonicalPath(".", context);
	if (!folder.ok) return `the working folder can't be read (${folder.error.message})`;
	const separator = folder.value.includes("/") ? "/" : "\\";
	if (folder.value.endsWith(separator)) return "the working folder is a whole disk: work in a folder of it";
	const placed = await env.absolutePath(path, context);
	if (!placed.ok) return placed.error.message;
	// The nearest part of the path that exists, itself perhaps a link: what is below it will be made there.
	let nearest = placed.value;
	for (;;) {
		const info = await env.fileInfo(nearest, context);
		if (info.ok) break;
		if (info.error.code !== "not_found") return info.error.message;
		const parent = await env.absolutePath(`${nearest}${separator}..`, context);
		if (!parent.ok) return parent.error.message;
		if (parent.value === nearest) return "no such disk";
		nearest = parent.value;
	}
	const real = await env.canonicalPath(nearest, context);
	if (!real.ok) return `${nearest} is a link that leads nowhere`;
	if (real.value === folder.value || real.value.startsWith(`${folder.value}${separator}`)) return undefined;
	return `it is outside the working folder, ${folder.value}`;
}

/** `target` with another `key`. A proxy, since its other methods need the object they belong to. */
function replacing<T extends object, K extends keyof T>(target: T, key: K, value: T[K]): T {
	return new Proxy(target, {
		get: (_, asked) => {
			if (asked === key) return value;
			const found = Reflect.get(target, asked, target);
			return typeof found === "function" ? found.bind(target) : found;
		},
	});
}
