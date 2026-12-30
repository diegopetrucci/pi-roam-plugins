// The small app that shows notifications on macOS. A notification has the icon and name of the app that sends it, and
// osascript's are Script Editor's, so the plugin makes an app of its own: from the text below, with macOS's own tools,
// in Pi's cache. Nothing is downloaded, and the app holds no code but these scripts and Apple's applet.
import { execFile, spawn } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync } from "node:fs";
import { cp, mkdir, mkdtemp, readFile, rename, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { promisify } from "node:util";
import type { Note } from "./channels.ts";

const LIMIT_MS = 10_000;
const BUNDLE_ID = "io.github.diegopetrucci.pi-roam-notify";

/** Where the app and what it leaves behind are kept, in Pi's cache folder. */
export const appFolder = (cacheDir: string): string => join(cacheDir, "notify");
/** The file in that folder where the app leaves the session's id when a person clicks its notification. */
export const CLICKED = "clicked";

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

/** About how many of a session's notifications stay in Notification Center: its newest. */
const KEPT = 5;

// JavaScript for Automation. With a note in PI_NOTIFY it shows it, and writes a line: `sent`, or why it isn't shown:
// `denied`, `asking` or `failed: ` and why. A line `handed over` comes first once macOS may have the note. Without one it was opened by a click on a notification: it
// leaves the session's id for Pi (`clicks.ts`), and brings the Pi Roam app forward.
// A completion handler runs on another thread, where the script may not touch what it is given: `answerOf` hands that
// to the main thread.
const SCRIPT = String.raw`
ObjC.import("AppKit");
ObjC.import("UserNotifications");

function answerOf(limitMs, start) {
	let answer;
	start((...given) => { answer = given; });
	if (!waitFor(limitMs, () => answer !== undefined)) throw new Error("macOS didn't answer");
	return answer;
}

function waitFor(limitMs, done) {
	const end = Date.now() + limitMs;
	while (!done()) {
		if (Date.now() > end) return false;
		$.NSRunLoop.currentRunLoop.runUntilDate($.NSDate.dateWithTimeIntervalSinceNow(0.02));
	}
	return true;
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
		// One of those running asks: the one with the lowest process id, so that one always does.
		const running = $.NSRunningApplication.runningApplicationsWithBundleIdentifier($.NSBundle.mainBundle.bundleIdentifier);
		const me = Number($.NSProcessInfo.processInfo.processIdentifier);
		for (let i = 0; i < Number(running.count); i++) {
			if (Number(running.objectAtIndex(i).processIdentifier) < me) return;
		}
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
	if (note.session !== undefined) {
		try {
			removeOld(center, note.session);
		} catch {
			// They stay, and this one shows.
		}
		// macOS groups by the first, and gives the rest back at a click.
		content.threadIdentifier = note.session;
		content.userInfo = $({ session: note.session, file: note.file });
	}
	const id = $.NSUUID.UUID.UUIDString;
	const request = $.UNNotificationRequest.requestWithIdentifierContentTrigger(id, content, $());
	say("handed over");
	const error = answerOf(3000, (done) => center.addNotificationRequestWithCompletionHandler(request, done))[0];
	say(error === undefined || error.isNil() ? "sent" : "failed: " + error.localizedDescription.js);
}

// Makes room for another one of the session: one that is busy for days would leave one after each answer. macOS may not
// list the last few yet: a short burst stays over the limit until the next one.
function removeOld(center, session) {
	const delivered = answerOf(3000, (done) => center.getDeliveredNotificationsWithCompletionHandler(done))[0];
	const those = [];
	for (let i = 0; i < Number(delivered.count); i++) {
		const { date, request } = delivered.objectAtIndex(i);
		if (request.content.threadIdentifier.js === session) {
			those.push({ id: request.identifier.js, at: Number(date.timeIntervalSince1970) });
		}
	}
	const old = those.sort((a, b) => b.at - a.at).slice(${KEPT - 1});
	if (old.length > 0) center.removeDeliveredNotificationsWithIdentifiers($(old.map(({ id }) => id)));
}

/** Whether macOS told of a click. */
let clicked = false;
/** Whether the Pi Roam app is being opened. */
let opening = false;
/** Kept here: the center doesn't keep it. */
let listener;

// Called before the app has finished launching. macOS tells of the click that opened it right then, and only once. It
// tells an app that already runs too, as while it shows another notification: so the click is followed right here.
function listen() {
	ObjC.registerSubclass({
		name: "PiNotifyClicks",
		superclass: "NSObject",
		methods: {
			"userNotificationCenter:didReceiveNotificationResponse:withCompletionHandler:": {
				types: ["void", ["id", "id", "id"]],
				implementation: told,
			},
		},
	});
	listener = $.PiNotifyClicks.alloc.init;
	$.UNUserNotificationCenter.currentNotificationCenter.delegate = listener;
}

function told(_center, response, done) {
	clicked = true;
	try {
		// Neither is in a notification sent by an older version of the plugin.
		const { session, file } = ObjC.deepUnwrap(response.notification.request.content.userInfo);
		if (session !== undefined) $(session).writeToFileAtomicallyEncodingError(file, true, $.NSUTF8StringEncoding, $());
		bringForward();
	} finally {
		// Calls it: a block takes a message of this name.
		done.invoke;
	}
}

function bringForward() {
	const workspace = $.NSWorkspace.sharedWorkspace;
	const app = workspace.URLForApplicationWithBundleIdentifier("com.earendil.pi-roam");
	if (opening || app.isNil()) return;
	opening = true;
	// Not openURL: macOS takes an app opened as a file for one that is about to be changed, and warns of it.
	const how = $.NSWorkspaceOpenConfiguration.configuration;
	workspace.openApplicationAtURLConfigurationCompletionHandler(app, how, () => { opening = false; });
}

function launched() {
	const note = $.NSProcessInfo.processInfo.environment.objectForKey("PI_NOTIFY");
	try {
		if (!note.isNil()) show(JSON.parse(note.js));
		// Without a click it was opened by hand.
		else if (!waitFor(2000, () => clicked)) bringForward();
	} finally {
		waitFor(5000, () => !opening);
	}
}
`;

// The applet's own part, in AppleScript: it runs SCRIPT inside the app. An applet that osacompile makes loads its script
// only once it has launched, too late for the click that opened it. An error ends the app without an answer: one left alone could open a window.
const DELEGATE = `
script CocoaAppletAppDelegate
	property parent : class "NSObject"
	property js : missing value

	on applicationWillFinishLaunching:aNotification
		try
			(current application's NSBundle's bundleWithPath:"/System/Library/Frameworks/OSAKit.framework")'s load()
			set thePath to current application's NSBundle's mainBundle()'s pathForResource:"main" ofType:"js"
			set theSource to current application's NSString's stringWithContentsOfFile:thePath encoding:4 |error|:(missing value)
			set theLanguage to current application's OSALanguage's languageForName:"JavaScript"
			set js to current application's OSAScript's alloc()'s initWithSource:theSource language:theLanguage
			js's executeHandlerWithName:"listen" arguments:{} |error|:(missing value)
		end try
	end applicationWillFinishLaunching:

	on applicationDidFinishLaunching:aNotification
		-- After this: macOS tells of the click once it is done.
		current application's NSTimer's scheduledTimerWithTimeInterval:0 target:me selector:"launched:" userInfo:(missing value) repeats:false
	end applicationDidFinishLaunching:

	on launched:aTimer
		try
			js's executeHandlerWithName:"launched" arguments:{} |error|:(missing value)
		end try
		current application's NSApp's terminate:me
	end launched:
end script
`;

// Tells macOS where the app is: it refuses the notifications of one it doesn't know.
const REGISTER = `
ObjC.import("CoreServices");
function run([path]) {
	const status = $.LSRegisterURL($.NSURL.fileURLWithPath(path), true);
	if (Number(status) !== 0) throw new Error("LSRegisterURL answered " + status);
}
`;

/** Script Editor's template for an app of one's own, which comes with macOS. */
const TEMPLATE = "/Library/Application Support/Script Editor/Templates/Cocoa-AppleScript Applet.app/Contents";
const EXECUTABLE = "CocoaApplet";

const INFO = {
	CFBundleExecutable: EXECUTABLE,
	CFBundleIconFile: "applet",
	CFBundleIdentifier: BUNDLE_ID,
	CFBundleInfoDictionaryVersion: "6.0",
	CFBundleName: "Pi",
	CFBundlePackageType: "APPL",
	// Not in the Dock.
	LSUIElement: true,
	NSMainNibFile: "MainMenu",
	NSPrincipalClass: "NSApplication",
};

/** Changes with everything the app is made from: another one is made then. */
const VERSION = createHash("sha256")
	.update(JSON.stringify([SCRIPT, DELEGATE, REGISTER, INFO, ICON, BADGES]))
	.digest("hex");

const execute = promisify(execFile);
const tool = (program: string, ...args: string[]) => execute(program, args, { timeout: LIMIT_MS });

type Register = (app: string) => Promise<unknown>;
const register: Register = (app) => tool("osascript", "-l", "JavaScript", "-e", REGISTER, app);

/**
 * Copies the template's program to `to`. After a click macOS opens the app whose signature is that of the process which
 * sent the notification, also when several Pis have one. On Apple silicon the program comes in several variants, each with a signature, and macOS may
 * run one and compare another: only the one that every such Mac runs is kept.
 */
async function copyExecutable(to: string): Promise<void> {
	const from = join(TEMPLATE, "MacOS", EXECUTABLE);
	// Asked of the Mac: Node may be an Intel one on Apple silicon. An Intel Mac doesn't know the name.
	const { stdout } = await tool("sysctl", "-n", "hw.optional.arm64").catch(() => ({ stdout: "" }));
	if (stdout.trim() === "1") await tool("ditto", "--arch", "arm64e", from, to);
	// ditto writes nothing when there is no such variant.
	if (!existsSync(to)) await cp(from, to);
}

/** Makes the app in `folder`, unless this version is there; answers its path. */
async function make(folder: string, register: Register): Promise<string> {
	const app = join(folder, "Pi.app");
	const stamp = join(folder, "version");
	const made = (await readFile(stamp, "utf8").catch(() => "")) === VERSION;
	if (made && existsSync(join(app, "Contents", "MacOS", EXECUTABLE))) return app;
	await mkdir(folder, { recursive: true });
	const work = await mkdtemp(join(folder, "make-"));
	try {
		const fresh = join(work, "Pi.app");
		const resources = join(fresh, "Contents", "Resources");
		await mkdir(resources, { recursive: true });
		await cp(join(TEMPLATE, "Resources", "Base.lproj"), join(resources, "Base.lproj"), { recursive: true });
		await copyExecutable(join(fresh, "Contents", "MacOS", EXECUTABLE));
		const plist = join(fresh, "Contents", "Info.plist");
		await writeFile(plist, JSON.stringify(INFO));
		await tool("plutil", "-convert", "xml1", plist);
		await writeFile(join(resources, "main.js"), SCRIPT);
		await tool("osacompile", "-o", join(resources, "CocoaAppletAppDelegate.scpt"), "-e", DELEGATE);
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
		await register(app);
		await writeFile(stamp, VERSION);
		return app;
	} finally {
		await rm(work, { recursive: true, force: true });
	}
}

const making = new Map<string, Promise<string>>();

/** Makes the app in `folder` once, however many notifications ask for it; a failed try is made again. */
export function macApp(folder: string, registerIt = register): Promise<string> {
	let app = making.get(folder);
	if (app === undefined) {
		app = make(folder, registerIt).finally(() => making.delete(folder));
		making.set(folder, app);
	}
	return app;
}

/** The apps with a process that took too long and still runs: no other is started beside it, or they would pile up. */
const stuck = new Set<string>();
/** Each app's last notification: the next one waits for its answer, so that at most one process gets stuck. */
const turns = new Map<string, Promise<unknown>>();

/**
 * Has `app` show `note`, asked for once it is its turn; answers whether it did. It throws when macOS may have the note and didn't say: sending it
 * another way could show it twice. The app is left running: it may be waiting for a person's permission.
 */
export function showWith(app: string, note: () => Note, limitMs = LIMIT_MS): Promise<boolean> {
	const shown = (turns.get(app) ?? Promise.resolve()).then(() => !stuck.has(app) && start(app, note(), limitMs));
	turns.set(
		app,
		shown.catch(() => {}),
	);
	return shown;
}

function start(app: string, note: Note, limitMs: number): Promise<boolean> {
	return new Promise((resolve, reject) => {
		const { session, title, body, failed } = note;
		const given = { session, file: join(app, "..", CLICKED), title, body, badge: failed ? "failed" : "ready" };
		const child = spawn(join(app, "Contents", "MacOS", EXECUTABLE), [], {
			// Not ended with Pi: ending it answers macOS's question with a no.
			detached: true,
			env: { ...process.env, PI_NOTIFY: JSON.stringify(given) },
			stdio: ["ignore", "pipe", "ignore"],
		});
		let said = "";
		const unknown = () => reject(new Error("macOS didn't confirm the notification: it may still show"));
		const timer = setTimeout(() => {
			// It may still hand the note over. It isn't ended: it may have just asked for permission.
			stuck.add(app);
			child.once("exit", () => stuck.delete(app));
			child.unref();
			child.stdout.destroy();
			unknown();
		}, limitMs);
		child.stdout.setEncoding("utf8").on("data", (chunk: string) => {
			said += chunk;
			const line = /^(sent|denied|asking|failed: .*)\n/m.exec(said)?.[1];
			if (line === undefined) return;
			clearTimeout(timer);
			child.unref();
			child.stdout.destroy();
			resolve(line === "sent");
		});
		child.on("error", () => {
			clearTimeout(timer);
			resolve(false);
		});
		// It has ended, and all it wrote is read.
		child.on("close", () => {
			clearTimeout(timer);
			if (said.includes("handed over\n")) unknown();
			else resolve(false);
		});
	});
}

/** Shows `note`, asked for as it goes out, through the app kept in `folder`; answers whether it did. The first time, macOS asks the person. */
export async function showOnMac(folder: string, note: () => Note): Promise<boolean> {
	const app = await macApp(folder).catch(() => undefined);
	return app !== undefined && (await showWith(app, note));
}
