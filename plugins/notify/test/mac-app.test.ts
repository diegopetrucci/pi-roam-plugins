// The app that shows notifications on macOS. It is really made, with the system's tools, but neither registered nor run:
// macOS would ask whoever sits at this Mac for permission. What it may answer comes from a stand-in.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync, statSync } from "node:fs";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, it, type TestContext } from "node:test";
import { setTimeout as pause } from "node:timers/promises";
import { macApp, showWith } from "../mac-app.ts";

const skip = process.platform !== "darwin" && "macOS only";

it("is made once, with its own name and icon, and again when its files are gone", { skip }, async (t) => {
	const folder = await mkdtemp(join(tmpdir(), "notify-app-"));
	t.after(() => rm(folder, { recursive: true, force: true }));
	const registered: string[] = [];
	const make = () => macApp(folder, async (path) => registered.push(path));
	const [app, same] = await Promise.all([make(), make()]);
	assert.equal(app, same);
	assert.deepEqual(registered, [app]);
	const read = (key: string) =>
		execFileSync("plutil", ["-extract", key, "raw", join(app, "Contents", "Info.plist")], {
			encoding: "utf8",
		}).trim();
	assert.equal(read("CFBundleName"), "Pi");
	assert.equal(read("CFBundleIdentifier"), "io.github.diegopetrucci.pi-roam-notify");
	assert.equal(read("CFBundleVersion"), "2");
	for (const name of ["applet.icns", "ready.png", "failed.png"]) {
		assert.ok(statSync(join(app, "Contents", "Resources", name)).size > 0, name);
	}
	execFileSync("codesign", ["--verify", "--strict", app], { stdio: "pipe" });

	const mark = join(app, "mark");
	await writeFile(mark, "");
	await make();
	assert.ok(existsSync(mark), "it was there: not made again");
	await rm(app, { recursive: true });
	await make();
	assert.ok(existsSync(join(app, "Contents", "MacOS", "applet")));
});

describe("the app's answer", { skip: process.platform === "win32" }, () => {
	const note = { session: "s1", title: `it's "$(x)"`, body: "Ready for input", failed: false };
	const standIn = async (t: TestContext, script: string) => {
		const app = await mkdtemp(join(tmpdir(), "notify-app-"));
		t.after(() => rm(app, { recursive: true, force: true }));
		await mkdir(join(app, "Contents", "MacOS"), { recursive: true });
		await writeFile(join(app, "Contents", "MacOS", "applet"), `#!/bin/sh\n${script}\n`, { mode: 0o755 });
		return app;
	};

	it("is shown once macOS says so, the note unchanged", async (t) => {
		const app = await standIn(t, `printf %s "$PI_NOTIFY" > "\${0%/*}/note"; echo "handed over"; echo sent`);
		assert.equal(await showWith(app, () => note), true);
		const got = JSON.parse(await readFile(join(app, "Contents", "MacOS", "note"), "utf8"));
		assert.deepEqual(got, {
			session: "s1",
			file: join(app, "..", "clicked"),
			title: note.title,
			body: note.body,
			badge: "ready",
		});
	});

	for (const [what, script] of [
		["there is no permission", "echo denied"],
		["macOS refuses it", `echo "handed over"; echo "failed: no"`],
		["the app breaks before macOS has it", "exit 1"],
	] as const) {
		it(`is that it isn't shown when ${what}`, async (t) => {
			assert.equal(await showWith(await standIn(t, script), () => note), false);
		});
	}

	it("is that it isn't shown while the app waits for permission, and the app keeps waiting", async (t) => {
		const app = await standIn(t, `echo $$ > "\${0%/*}/pid"; echo asking; exec sleep 60`);
		assert.equal(await showWith(app, () => note), false);
		const pid = Number(await readFile(join(app, "Contents", "MacOS", "pid"), "utf8"));
		process.kill(pid, 0);
		process.kill(pid);
	});

	it("is an error when macOS may have it: another way could show it twice", async (t) => {
		await assert.rejects(
			showWith(await standIn(t, `echo "handed over"; exit 1`), () => note),
			/didn't confirm/,
		);
	});

	it("is an error when it takes too long, whatever it wrote: it may go on", async (t) => {
		for (const script of [`sleep 1; echo "handed over"`, "exec sleep 1"]) {
			await assert.rejects(
				showWith(await standIn(t, script), () => note, 300),
				/didn't confirm/,
			);
		}
	});

	it("is that it isn't shown while one that took too long still runs: no other is started", async (t) => {
		const app = await standIn(t, `echo $$ >> "\${0%/*}/pids"; exec sleep 60`);
		// At once: only the first is started, and the others wait for it.
		const [slow, ...others] = await Promise.allSettled([1, 2, 3].map(() => showWith(app, () => note, 500)));
		assert.equal(slow?.status, "rejected");
		assert.deepEqual(
			others,
			[1, 2].map(() => ({ status: "fulfilled", value: false })),
		);
		const pids = async () => (await readFile(join(app, "Contents", "MacOS", "pids"), "utf8")).trim().split("\n");
		const [first] = await pids();
		try {
			for (let n = 0; n < 5; n++) assert.equal(await showWith(app, () => note, 500), false);
			assert.deepEqual(await pids(), [first]);
		} finally {
			process.kill(Number(first));
		}
		await pause(300);
		await assert.rejects(
			showWith(app, () => note, 500),
			/didn't confirm/,
		);
		const started = await pids();
		process.kill(Number(started[1]));
		assert.equal(started.length, 2, "it ended: another may start");
	});

	it("is asked for its note once it is its turn: what it says may have changed", async (t) => {
		const app = await standIn(t, `echo "$PI_NOTIFY" >> "\${0%/*}/notes"; sleep 0.3; echo sent`);
		let body = "The answer.";
		const first = showWith(app, () => ({ ...note, body }));
		const second = showWith(app, () => ({ ...note, body }));
		await pause(150);
		body = "Ready for input";
		assert.deepEqual(await Promise.all([first, second]), [true, true]);
		const notes = (await readFile(join(app, "Contents", "MacOS", "notes"), "utf8")).trim().split("\n");
		assert.deepEqual(
			notes.map((each) => JSON.parse(each).body),
			["The answer.", "Ready for input"],
		);
	});

	it("is that it isn't shown when there is no app", async () => {
		assert.equal(await showWith("/nowhere", () => note), false);
	});
});
