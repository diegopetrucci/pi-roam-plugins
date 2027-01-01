// Folders to work in, with a `gn` in the PATH or without.
import {
	copyFileSync,
	existsSync,
	mkdirSync,
	mkdtempSync,
	readFileSync,
	realpathSync,
	rmSync,
	writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { delimiter, dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { NodeExecutionEnv } from "@earendil-works/pi-roam/v1/worker";

export function places() {
	const root = realpathSync(mkdtempSync(join(tmpdir(), "gnosis-")));
	const calls = join(root, "calls");
	const command = (folder: string, from?: string) => {
		mkdirSync(join(root, folder));
		const file = join(root, folder, "gn");
		if (from === undefined) writeFileSync(file, "#!/bin/sh\necho 'GN build tool' && exit 1\n", { mode: 0o755 });
		else copyFileSync(from, file);
	};
	command("bin", fileURLToPath(new URL("gn.mjs", import.meta.url)));
	command("other-bin");
	const node = dirname(process.execPath);
	const paths = {
		gn: [join(root, "bin"), node, "/usr/bin", "/bin"].join(delimiter),
		none: join(root, "nowhere"),
		other: [join(root, "other-bin"), "/usr/bin", "/bin"].join(delimiter),
	};
	/** Makes `files` below `folder` (a path ending in `/`: a folder) and answers its path. */
	const folder = (name: string, files: Readonly<Record<string, string>> = {}) => {
		mkdirSync(join(root, name), { recursive: true });
		for (const [path, content] of Object.entries(files)) {
			const full = join(root, name, path);
			mkdirSync(path.endsWith("/") ? full : dirname(full), { recursive: true });
			if (!path.endsWith("/")) writeFileSync(full, content);
		}
		return join(root, name);
	};
	return {
		root,
		paths,
		calls,
		folder,
		env: (cwd: string, path: keyof typeof paths = "gn") =>
			new NodeExecutionEnv({ cwd, shellEnv: { PATH: paths[path], GN_CALLS: calls, HOME: root } }),
		/** What `gn` was called with since the last time. */
		called: (): string[][] => {
			const lines = existsSync(calls) ? readFileSync(calls, "utf8").split("\n").slice(0, -1) : [];
			rmSync(calls, { force: true });
			return lines.map((line) => JSON.parse(line));
		},
		remove: () => rmSync(root, { recursive: true, force: true }),
	};
}
