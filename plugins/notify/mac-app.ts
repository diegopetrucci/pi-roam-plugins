// The small app that shows notifications on macOS. A notification has the icon and name of the app that sends it, and
// osascript's are Script Editor's, so the plugin makes an app of its own: from the text below, with macOS's own tools,
// in Pi's cache. Nothing is downloaded, and the app holds no code but this script and Apple's applet.
import { execFile, spawn } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync } from "node:fs";
import { mkdir, mkdtemp, readFile, rename, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { promisify } from "node:util";
import type { Note } from "./channels.ts";

const LIMIT_MS = 10_000;
const BUNDLE_ID = "io.github.diegopetrucci.pi-roam-notify";

const svg = (size: number, box: number, content: string): string =>
	`<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${box} ${box}">${content}</svg>`;

const badge = (color: string, mark: string): string =>
	svg(
		256,
		24,
		`<circle cx="12" cy="12" r="11" fill="${color}"/><path d="${mark}" fill="none" stroke="#fff" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>`,
	);

/** Pi's mark, on the rounded square macOS expects of an app's icon. */
const ICON = svg(
	512,
	1024,
	[
		`<linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff"/><stop offset="1" stop-color="#e9e9ec"/></linearGradient>`,
		`<rect x="100" y="100" width="824" height="824" rx="185" fill="url(#g)"/>`,
		`<g transform="translate(288 288) scale(112)">`,
		`<path fill="#e48a7a" d="M0 0h3v2h-1v-1h-2z"/><path fill="#4f8eb3" d="M0 1h1v1h1v1h-1v1h-1z"/><path fill="#eab65d" d="M3 2h1v2h-1z"/>`,
		"</g>",
	].join(""),
);
/** The pictures beside a notification's text. */
const BADGES = {
	ready: badge("#34c759", "M7 12.5l3.4 3.4L17 9"),
	failed: badge("#ff3b30", "M12 6.5v6.5M12 17v.01"),
};

// JavaScript for Automation. With a note in PI_NOTIFY it shows it, and writes `sent`, `denied`, `asking` or `failed: `
// and why. Without one it was opened by a click on a notification, and brings the Pi Roam app forward.
// A completion handler runs on another thread, where the script may not touch what it is given: `answerOf` hands that
// to the main thread.
const SCRIPT = String.raw`
ObjC.import("AppKit");
ObjC.import("UserNotifications");

function answerOf(limitMs, start) {
	let answer;
	start((...given) => { answer = given; });
	const end = Date.now() + limitMs;
	while (answer === undefined) {
		if (Date.now() > end) throw new Error("macOS didn't answer");
		$.NSRunLoop.currentRunLoop.runUntilDate($.NSDate.dateWithTimeIntervalSinceNow(0.02));
	}
	return answer;
}

function say(text) {
	$.NSFileHandle.fileHandleWithStandardOutput.writeData($(text + "\n").dataUsingEncoding($.NSUTF8StringEncoding));
}

function show(note) {
	const center = $.UNUserNotificationCenter.currentNotificationCenter;
	const settings = answerOf(3000, (done) => center.getNotificationSettingsWithCompletionHandler(done))[0];
	const status = Number(settings.authorizationStatus);
	if (status === 1) return say("denied");
	if (status === 0) {
		say("asking");
		const asking = $.NSRunningApplication.runningApplicationsWithBundleIdentifier($.NSBundle.mainBundle.bundleIdentifier);
		if (Number(asking.count) > 1) return;
		// macOS takes the question back, as a no, when the app that asks ends: it stays until there is an answer.
		answerOf(Infinity, (done) => center.requestAuthorizationWithOptionsCompletionHandler($.UNAuthorizationOptionAlert, done));
		return;
	}
	const content = $.UNMutableNotificationContent.alloc.init;
	content.title = note.title;
	content.body = note.body;
	const picture = $.NSBundle.mainBundle.URLForResourceWithExtension(note.badge, "png");
	const attachment = $.UNNotificationAttachment.attachmentWithIdentifierURLOptionsError("", picture, $(), $());
	if (!attachment.isNil()) content.attachments = $([attachment]);
	const request = $.UNNotificationRequest.requestWithIdentifierContentTrigger(note.id, content, $());
	const error = answerOf(3000, (done) => center.addNotificationRequestWithCompletionHandler(request, done))[0];
	if (error !== undefined && !error.isNil()) throw new Error(error.localizedDescription.js);
	say("sent");
}

function run() {
	const note = $.NSProcessInfo.processInfo.environment.objectForKey("PI_NOTIFY");
	if (note.isNil()) {
		const app = $.NSWorkspace.sharedWorkspace.URLForApplicationWithBundleIdentifier("com.earendil.pi-roam");
		if (!app.isNil()) $.NSWorkspace.sharedWorkspace.openURL(app);
		return;
	}
	try {
		show(JSON.parse(note.js));
	} catch (error) {
		say("failed: " + error.message);
	}
}
`;

// Tells macOS where the app is: it refuses the notifications of one it doesn't know.
const REGISTER = `
ObjC.import("CoreServices");
function run([path]) {
	const status = $.LSRegisterURL($.NSURL.fileURLWithPath(path), true);
	if (Number(status) !== 0) throw new Error("LSRegisterURL answered " + status);
}
`;

const PLIST: readonly (readonly [key: string, type: string, value: string])[] = [
	["CFBundleIdentifier", "-string", BUNDLE_ID],
	["CFBundleName", "-string", "Pi"],
	// Not in the Dock.
	["LSUIElement", "-bool", "true"],
];

/** Changes with everything the app is made from: another one is made then. */
const VERSION = createHash("sha256")
	.update(JSON.stringify([SCRIPT, REGISTER, PLIST, ICON, BADGES]))
	.digest("hex");

const execute = promisify(execFile);
const tool = (program: string, ...args: string[]) => execute(program, args, { timeout: LIMIT_MS });

/** Makes the app in `folder`, unless this version is there; answers its path. */
async function make(folder: string): Promise<string> {
	const app = join(folder, "Pi.app");
	const stamp = join(folder, "version");
	const made = (await readFile(stamp, "utf8").catch(() => "")) === VERSION;
	if (made && existsSync(join(app, "Contents", "MacOS", "applet"))) return app;
	await mkdir(folder, { recursive: true });
	const work = await mkdtemp(join(folder, "make-"));
	try {
		const fresh = join(work, "Pi.app");
		const resources = join(fresh, "Contents", "Resources");
		const plist = join(fresh, "Contents", "Info.plist");
		await tool("osacompile", "-l", "JavaScript", "-o", fresh, "-e", SCRIPT);
		for (const [key, type, value] of PLIST) await tool("plutil", "-replace", key, type, value, plist);
		// The applet's own icon: one in Assets.car comes before the .icns file.
		await tool("plutil", "-remove", "CFBundleIconName", plist).catch(() => {});
		await rm(join(resources, "Assets.car"), { force: true });
		const draw = async (name: string, picture: string, format: string, to: string) => {
			const from = join(work, `${name}.svg`);
			await writeFile(from, picture);
			await tool("sips", "-s", "format", format, from, "--out", join(resources, to));
		};
		await draw("icon", ICON, "icns", "applet.icns");
		for (const [name, picture] of Object.entries(BADGES)) await draw(name, picture, "png", `${name}.png`);
		await tool("codesign", "--force", "--sign", "-", fresh);
		await rm(stamp, { force: true });
		await rm(app, { recursive: true, force: true });
		await rename(fresh, app);
		await tool("osascript", "-l", "JavaScript", "-e", REGISTER, app);
		await writeFile(stamp, VERSION);
		return app;
	} finally {
		await rm(work, { recursive: true, force: true });
	}
}

const making = new Map<string, Promise<string>>();

/** Makes the app in `folder` once, however many notifications ask for it; a failed try is made again. */
export function macApp(folder: string): Promise<string> {
	let app = making.get(folder);
	if (app === undefined) {
		app = make(folder).finally(() => making.delete(folder));
		making.set(folder, app);
	}
	return app;
}

/** The first line `app` writes for `note`. The app is left running: it may be waiting for a person's permission. */
function answer(app: string, note: Note): Promise<string> {
	return new Promise((resolve, reject) => {
		const text = JSON.stringify({
			id: note.id,
			title: note.title,
			body: note.body,
			badge: note.failed ? "failed" : "ready",
		});
		const child = spawn(join(app, "Contents", "MacOS", "applet"), [], {
			// Not ended with Pi: ending it answers the question for the person.
			detached: true,
			env: { ...process.env, PI_NOTIFY: text },
			stdio: ["ignore", "pipe", "ignore"],
		});
		const timer = setTimeout(() => {
			child.kill();
			reject(new Error("the notification app didn't answer"));
		}, LIMIT_MS);
		let said = "";
		child.stdout.setEncoding("utf8").on("data", (chunk: string) => {
			said += chunk;
			if (!said.includes("\n")) return;
			clearTimeout(timer);
			child.unref();
			child.stdout.destroy();
			resolve(said.slice(0, said.indexOf("\n")));
		});
		child.on("error", (error) => {
			clearTimeout(timer);
			reject(error);
		});
		child.on("close", () => {
			clearTimeout(timer);
			reject(new Error("the notification app ended without an answer"));
		});
	});
}

/** Shows `note` through the app kept in `folder`; answers whether it was shown. The first time, macOS asks the person. */
export async function showOnMac(folder: string, note: Note): Promise<boolean> {
	return (await answer(await macApp(folder), note)) === "sent";
}
