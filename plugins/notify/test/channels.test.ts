// What each way to notify runs: a session's name and its agent's answer are anyone's text, so they must stay texts.
import assert from "node:assert/strict";
import { it } from "node:test";
import { BODY_MAX, desktopCommand, isTopic } from "../channels.ts";
import { oneLine } from "../plain-text.ts";

const note = { id: "1", title: `-n "it's" ’; rm $(x) \\`, body: "Ready for input", failed: false };

it("quotes the title for AppleScript", () => {
	assert.deepEqual(desktopCommand("macos", note), [
		"osascript",
		"-e",
		`display notification "Ready for input" with title "-n \\"it's\\" ’; rm $(x) \\\\"`,
	]);
});

it("ends notify-send's options before the title", () => {
	assert.deepEqual(desktopCommand("linux", note).slice(-3), ["--", note.title, note.body]);
});

it("gives a failure another icon on Linux", () => {
	assert.ok(desktopCommand("linux", note).includes("--icon=dialog-information"));
	assert.ok(desktopCommand("linux", { ...note, failed: true }).includes("--icon=dialog-error"));
});

it("doubles every quote PowerShell ends a text at", () => {
	assert.ok(desktopCommand("windows", note).at(-1)!.includes(`'-n "it''s" ’’; rm $(x) \\'`));
});

it("keeps an answer a text on every system", () => {
	const body = oneLine(`--help "$(id)" 'x' ’\u0000\n\\n <b>&amp;</b> \u202Eexe`, BODY_MAX);
	const hostile = { ...note, body };
	assert.equal(body, `--help "$(id)" 'x' ’ \\n <b>&amp;</b> exe`);
	assert.ok(
		desktopCommand("macos", hostile)[2]!.startsWith(
			String.raw`display notification "--help \"$(id)\" 'x' ’ \\n <b>&amp;</b> exe" with title "`,
		),
	);
	// notify-send turns the escapes back, and the desktop the HTML.
	assert.equal(
		desktopCommand("linux", hostile).at(-1),
		String.raw`--help "$(id)" 'x' ’ \\n &lt;b&gt;&amp;amp;&lt;/b&gt; exe`,
	);
	assert.ok(
		desktopCommand("windows", hostile).at(-1)!.includes(String.raw`('--help "$(id)" ''x'' ’’ \n <b>&amp;</b> exe')`),
	);
});

it("takes an ntfy topic's full address only", () => {
	for (const topic of ["https://ntfy.sh/my-topic", "http://pi.local:8080/ntfy/my_topic"]) assert.ok(isTopic(topic));
	for (const other of [
		"my-topic",
		"https://ntfy.sh",
		"https://ntfy.sh/",
		"https://ntfy.sh/a?b=c",
		"https://me:pw@ntfy.sh/a",
		"file:///etc/passwd",
	]) {
		assert.ok(!isTopic(other), other);
	}
});
