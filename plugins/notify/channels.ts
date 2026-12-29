// The ways a notification goes out: the operating system's notifications, a sound, an ntfy topic. The desktop and sound
// commands come from the pi extension `notify` (github.com/diegopetrucci/pi-extensions).
import { execFile } from "node:child_process";
import type { Settings } from "./contract.ts";
import { appFolder, showOnMac } from "./mac-app.ts";
import { oneLine } from "./plain-text.ts";

export type Note = {
	/** The session it is about (none: a test): on macOS they are grouped by it, and a click opens it. */
	readonly session?: string;
	/** The session's page for another device; none on a Pi without a public address. */
	readonly link?: string | undefined;
	readonly title: string;
	readonly body: string;
	/** Whether it tells of a failure: it looks different then. */
	readonly failed: boolean;
};
export type System = "macos" | "linux" | "windows";
type Command = readonly [program: string, ...args: string[]];

const LIMIT_MS = 10_000;
const TOPIC = /^https?:\/\/[^\s/@?#]+(?:\/[^\s/@?#]+)*\/[A-Za-z0-9_-]{1,64}$/;

/** Whether `address` is an ntfy topic's: a server's, then the topic's name. */
export const isTopic = (address: string): boolean => TOPIC.test(address) && URL.canParse(address);

/**
 * The most a notification says, in UTF-16 units: a phone shows its title on one line, and four lines of 40 to 55
 * characters of its text. Nothing more is sent than is likely read.
 */
const TITLE_MAX = 80;
export const BODY_MAX = 240;

/** PowerShell ends a single-quoted text at a typographic quote too: each one is doubled. */
const powershellText = (text: string): string => `'${text.replace(/['‘’‚‛]/g, "$&$&")}'`;

/** notify-send reads backslash escapes in a body, and the desktop reads HTML in it: `text` stays as it is. */
const notifySendBody = (text: string): string =>
	text.replaceAll("\\", "\\\\").replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");

const powershell = (script: string): Command => ["powershell.exe", "-NoProfile", "-Command", script];

function toastScript({ title, body }: Note): string {
	const type = "Windows.UI.Notifications";
	const manager = `[${type}.ToastNotificationManager]`;
	return [
		`[${type}.ToastNotificationManager, ${type}, ContentType = WindowsRuntime] > $null`,
		`$xml = ${manager}::GetTemplateContent([${type}.ToastTemplateType]::ToastText02)`,
		"$texts = $xml.GetElementsByTagName('text')",
		`$texts[0].AppendChild($xml.CreateTextNode(${powershellText(title)})) > $null`,
		`$texts[1].AppendChild($xml.CreateTextNode(${powershellText(body)})) > $null`,
		`${manager}::CreateToastNotifier('Pi').Show([${type}.ToastNotification]::new($xml))`,
	].join("; ");
}

/** The command that shows `note` on `system`; on macOS, where the plugin's own app can't. A session's name and its agent's answer are anyone's text: they never reach a shell or a script unquoted. */
export function desktopCommand(system: System, note: Note): Command {
	switch (system) {
		case "macos":
			// JSON's quotes are AppleScript's, for a text without control characters.
			return [
				"osascript",
				"-e",
				`display notification ${JSON.stringify(note.body)} with title ${JSON.stringify(note.title)}`,
			];
		case "linux":
			return [
				"notify-send",
				"--app-name=Pi",
				`--icon=${note.failed ? "dialog-error" : "dialog-information"}`,
				"--",
				note.title,
				notifySendBody(note.body),
			];
		case "windows":
			return powershell(toastScript(note));
	}
}

/** The commands that play a sound on `system`: the next one is tried when one fails. */
export function soundCommands(system: System): readonly Command[] {
	switch (system) {
		case "macos":
			return [["afplay", "/System/Library/Sounds/Glass.aiff"]];
		case "linux":
			return [
				["canberra-gtk-play", "-i", "complete"],
				["paplay", "/usr/share/sounds/freedesktop/stereo/complete.oga"],
			];
		case "windows":
			return [powershell("[console]::beep(1000, 250)")];
	}
}

/** This machine's system; Linux inside Windows (WSL) notifies through Windows. */
function thisSystem(): System {
	if (process.platform === "win32" || process.env.WSL_DISTRO_NAME) return "windows";
	return process.platform === "darwin" ? "macos" : "linux";
}

function run([program, ...args]: Command): Promise<void> {
	return new Promise((resolve, reject) => {
		execFile(program, args, { timeout: LIMIT_MS, windowsHide: true }, (error, _stdout, stderr) => {
			// The error's own message repeats the whole command.
			if (error === null) resolve();
			else reject(new Error(`${program} failed: ${stderr.trim() || (error.code ?? error.signal)}`));
		});
	});
}

/** Shows `note`, asked for as it goes out, on this machine. `cacheDir` is Pi's: macOS's notification app is made there. */
async function showOnDesktop(system: System, note: () => Note, cacheDir: string): Promise<void> {
	// Not shown: the app couldn't be made, or the person hasn't allowed its notifications. Script Editor's may be.
	if (system === "macos" && (await showOnMac(appFolder(cacheDir), note))) return;
	await run(desktopCommand(system, note()));
}

async function playSound(system: System): Promise<void> {
	let failure: unknown;
	for (const command of soundCommands(system)) {
		try {
			return await run(command);
		} catch (error) {
			failure = error;
		}
	}
	throw failure;
}

/** Publishes as JSON, to the server's address: a header couldn't carry every title. */
async function publish(address: string, note: Note): Promise<void> {
	const at = address.lastIndexOf("/") + 1;
	const response = await fetch(address.slice(0, at), {
		method: "POST",
		// ntfy shows a tag that names an emoji as that emoji, before the title.
		body: JSON.stringify({
			topic: address.slice(at),
			title: note.title,
			message: note.body,
			tags: [note.failed ? "exclamation" : "white_check_mark"],
			// What a tap on it opens; left out, the ntfy app.
			click: note.link,
		}),
		signal: AbortSignal.timeout(LIMIT_MS),
	});
	await response.body?.cancel();
	if (!response.ok) throw new Error(`ntfy answered ${response.status}`);
}

/**
 * Sends a notification through everything that is on; answers what went wrong, one text per failure, and never throws.
 * Each way asks `given` for the note at the moment it sends it: what it says may change while it waits.
 */
export async function deliver(settings: Settings, given: () => Note, cacheDir: string): Promise<string[]> {
	const note = (): Note => {
		const { title, body, ...rest } = given();
		return { ...rest, title: oneLine(title, TITLE_MAX) || "Pi", body: oneLine(body, BODY_MAX) };
	};
	const system = thisSystem();
	const sent = await Promise.allSettled([
		settings.desktop && showOnDesktop(system, note, cacheDir),
		settings.sound && playSound(system),
		settings.ntfy !== "" && publish(settings.ntfy, note()),
	]);
	return sent.flatMap((result) =>
		result.status === "fulfilled"
			? []
			: [result.reason instanceof Error ? result.reason.message : String(result.reason)],
	);
}
