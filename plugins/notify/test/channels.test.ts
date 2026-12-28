// What each way to notify runs: a session's name is anyone's text, so it must stay a text.
import assert from "node:assert/strict";
import { it } from "node:test";
import { desktopCommand, isTopic } from "../channels.ts";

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
