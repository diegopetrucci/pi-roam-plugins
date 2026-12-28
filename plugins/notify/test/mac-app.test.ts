// The app that shows notifications on macOS, really made with the system's tools. It isn't run: macOS would ask whoever
// sits at this Mac for permission.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync, statSync } from "node:fs";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { it } from "node:test";
import { macApp } from "../mac-app.ts";

const skip = process.platform !== "darwin" && "macOS only";

it("is made once, with its own name and icon, and again when its files are gone", { skip }, async (t) => {
	const folder = await mkdtemp(join(tmpdir(), "notify-app-"));
	t.after(() => rm(folder, { recursive: true, force: true }));
	const [app, same] = await Promise.all([macApp(folder), macApp(folder)]);
	assert.equal(app, same);
	const read = (key: string) =>
		execFileSync("plutil", ["-extract", key, "raw", join(app, "Contents", "Info.plist")], {
			encoding: "utf8",
		}).trim();
	assert.equal(read("CFBundleName"), "Pi");
	assert.equal(read("CFBundleIdentifier"), "io.github.diegopetrucci.pi-roam-notify");
	for (const name of ["applet.icns", "ready.png", "failed.png"]) {
		assert.ok(statSync(join(app, "Contents", "Resources", name)).size > 0, name);
	}
	execFileSync("codesign", ["--verify", "--strict", app], { stdio: "pipe" });

	const mark = join(app, "mark");
	await writeFile(mark, "");
	await macApp(folder);
	assert.ok(existsSync(mark), "it was there: not made again");
	await rm(app, { recursive: true });
	await macApp(folder);
	assert.ok(existsSync(join(app, "Contents", "MacOS", "applet")));
});
