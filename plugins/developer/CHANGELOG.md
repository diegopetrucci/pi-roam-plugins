# Changelog

Notable user-facing changes to this package are listed here, newest first.

## [0.2.0] - 2027-01-02

- **Changed: it works in the background.** The tool answers at once, and the report reaches your agent later as a message, so you can go on meanwhile. A script of yours that needs the report in the call passes `wait: true`.
- Subagents, such as a project's threads, can ask too and get the report themselves.
- Failures, stops and the end of its time are reported. At most six of these subagents work in a session at once, those of the other three plugins included.
- While one developer works in a folder, no second one is started there.
- Agents are told what to hand over to it. They still rarely do it by themselves, so say so when you want it.
- Its name now says what it is about, such as "Developer: JSON export" instead of `developer-18`.

## [0.1.4] - 2027-01-01

- No changes to the plugin. Its README now shows a picture of it.

## [0.1.3] - 2026-12-31

- No changes to the plugin. Its README now tells users of the Mac app to install from the `release` branch, which follows the latest release.

## [0.1.2] - 2026-12-29

- No changes to the plugin. It is now developed and tested against Pi Roam 1.12.0; it still needs 1.10.0 or a later 1.x.

## [0.1.1] - 2026-12-28

- No changes to the plugin. This version is published by the release workflow, so npm shows its provenance: which commit it was built from.

## [0.1.0] - 2026-12-28

- First release. Your agent can hand one task to a subagent that implements it, runs the checks and reports.
- It works in your session's folder, or in another one you name, on your session's model unless you name one.
- Its write and edit tools refuse files outside that folder, except through a hard link, which they can't recognise. It can also run any command and use the tools of every connected MCP server, without asking you, and those have no such limit.
