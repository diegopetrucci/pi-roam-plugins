// The app that shows notifications on macOS. It is really made, with the system's tools, but not registered, and never
// run to show one: macOS would ask whoever sits at this Mac for permission. What it may answer comes from a stand-in.
import assert from "node:assert/strict";
import { execFileSync, spawn, spawnSync } from "node:child_process";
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
	assert.ok(existsSync(join(app, "Contents", "MacOS", "CocoaApplet")));
});

// Opens an app as macOS does after a click on its notification: with the click in the launch's own event. No public class
// makes one, so this uses macOS's own; a macOS that changes them fails here, not in the plugin.
const CLICK = `
ObjC.import("AppKit");
ObjC.import("UserNotifications");
function run([app, session, file]) {
	const code = (text) => [...text].reduce((all, each) => all * 256 + each.charCodeAt(0), 0);
	const content = $.UNMutableNotificationContent.alloc.init;
	content.userInfo = $({ session, file });
	const request = $.UNNotificationRequest.requestWithIdentifierContentTrigger("1", content, $());
	const click = $.UNNotificationResponse.responseWithNotificationActionIdentifier(
		$.UNNotification.notificationWithRequestDate(request, $.NSDate.date),
		$.UNNotificationDefaultActionIdentifier,
	);
	const data = $.NSKeyedArchiver.archivedDataWithRootObjectRequiringSecureCodingError(click, true, $());
	const event = $.NSAppleEventDescriptor.appleEventWithEventClassEventIDTargetDescriptorReturnIDTransactionID(
		code("aevt"), code("oapp"), $(), -1, 0);
	event.setParamDescriptorForKeyword(
		$.NSAppleEventDescriptor.descriptorWithDescriptorTypeData(code("unot"), data), code("prdt"));
	const how = $.NSWorkspaceOpenConfiguration.configuration;
	how.activates = false;
	how.appleEvent = event;
	let opened = false;
	$.NSWorkspace.sharedWorkspace.openApplicationAtURLConfigurationCompletionHandler(
		$.NSURL.fileURLWithPath(app), how, () => { opened = true; });
	const end = Date.now() + 10000;
	while (!opened && Date.now() < end) $.NSRunLoop.currentRunLoop.runUntilDate($.NSDate.dateWithTimeIntervalSinceNow(0.05));
}
`;

describe("the app itself", { skip }, () => {
	/** The app, made, with `change` made to its script. To macOS it is another one than people use, with no Pi Roam to open. */
	const real = async (t: TestContext, change: (script: string) => string = (script) => script) => {
		const folder = await mkdtemp(join(tmpdir(), "notify-app-"));
		t.after(() => rm(folder, { recursive: true, force: true }));
		const app = await macApp(folder, async () => {});
		const contents = join(app, "Contents");
		const id = ["-replace", "CFBundleIdentifier", "-string", "local.pi-roam-notify-test"];
		execFileSync("plutil", [...id, join(contents, "Info.plist")]);
		const script = join(contents, "Resources", "main.js");
		await writeFile(script, change((await readFile(script, "utf8")).replace("com.earendil.pi-roam", "local.none")));
		execFileSync("codesign", ["--force", "--sign", "-", app], { stdio: "pipe" });
		return { app, file: join(folder, "clicked") };
	};
	const eventually = async (what: string, done: () => boolean) => {
		const end = Date.now() + 15_000;
		while (!done()) {
			assert.ok(Date.now() < end, what);
			await pause(100);
		}
	};
	const runs = (app: string) => spawnSync("pgrep", ["-f", `${app}/Contents/MacOS`]).status === 0;

	it("learns the session of the click that opened it, leaves it for Pi, and ends", async (t) => {
		const { app, file } = await real(t);
		execFileSync("osascript", ["-l", "JavaScript", "-e", CLICK, app, "session-1", file], { stdio: "pipe" });
		await eventually("no session was left", () => existsSync(file));
		assert.equal(await readFile(file, "utf8"), "session-1");
		await eventually("it still runs", () => !runs(app));
	});

	it("follows a click it is told of while it shows a notification, and goes on with that", async (t) => {
		// In place of showing one, which would ask for permission: a click comes, then the notification is done.
		const { app, file } = await real(
			t,
			(script) => `${script}
function show({ session, file }) {
	const userInfo = $({ session, file });
	const click = { notification: { request: { content: { userInfo } } } };
	const handled = $.NSBlockOperation.blockOperationWithBlock(() => say("handled"));
	told($(), click, handled.executionBlocks.objectAtIndex(0));
	say("sent");
}`,
		);
		const note = JSON.stringify({ session: "session-2", file });
		const env = { ...process.env, PI_NOTIFY: note };
		const { status, stdout } = spawnSync(join(app, "Contents", "MacOS", "CocoaApplet"), {
			env,
			encoding: "utf8",
			timeout: 15_000,
		});
		assert.deepEqual([status, stdout], [0, "handled\nsent\n"]);
		assert.equal(await readFile(file, "utf8"), "session-2");
	});

	it("has the same signature running as on the disk: macOS finds the app to open by it", async (t) => {
		const { app } = await real(t, () => "function listen() {}\nfunction launched() { delay(5); }");
		const child = spawn(join(app, "Contents", "MacOS", "CocoaApplet"), { stdio: "ignore" });
		t.after(() => child.kill());
		await pause(1_500);
		const hash = (what: string) =>
			/^CDHash=.+$/m.exec(spawnSync("codesign", ["-dvvv", what], { encoding: "utf8" }).stderr)?.[0];
		assert.ok(hash(app));
		assert.equal(hash(`+${child.pid}`), hash(app));
	});

	it("ends by itself when its script is broken", async (t) => {
		const { app } = await real(t, () => "function (");
		const { status, stdout } = spawnSync(join(app, "Contents", "MacOS", "CocoaApplet"), {
			encoding: "utf8",
			timeout: 15_000,
		});
		assert.deepEqual([status, stdout], [0, ""]);
	});
});

describe("the app's answer", { skip: process.platform === "win32" }, () => {
	const note = { session: "s1", title: `it's "$(x)"`, body: "Ready for input", failed: false };
	const standIn = async (t: TestContext, script: string) => {
		const app = await mkdtemp(join(tmpdir(), "notify-app-"));
		t.after(() => rm(app, { recursive: true, force: true }));
		await mkdir(join(app, "Contents", "MacOS"), { recursive: true });
		await writeFile(join(app, "Contents", "MacOS", "CocoaApplet"), `#!/bin/sh\n${script}\n`, { mode: 0o755 });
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
