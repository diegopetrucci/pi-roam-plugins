# Changelog

Notable user-facing changes to this package are listed here, newest first.

## [0.2.0] - 2027-01-02

- **Changed: it works in the background.** The tool answers at once, and the report reaches your agent later as a message, so you can go on meanwhile. A script of yours that needs the report in the call passes `wait: true`.
- Subagents, such as a project's threads, can ask too and get the report themselves.
- Failures, stops and the end of its time are reported. At most six of these subagents work in a session at once, those of the other three plugins included.
- The report says that it is another model's advice, to check before acting on it.
- Agents are told when to ask. They still rarely do it by themselves, so say so when you want it.
- Its name now says what it is about, such as "Contrarian: New search" instead of `contrarian-18`.

## [0.1.4] - 2027-01-01

- No changes to the plugin. Its README now shows a picture of it.

## [0.1.3] - 2026-12-31

- No changes to the plugin. Its README now tells users of the Mac app to install from the `release` branch, which follows the latest release.

## [0.1.2] - 2026-12-29

- No changes to the plugin. It is now developed and tested against Pi Roam 1.12.0; it still needs 1.10.0 or a later 1.x.

## [0.1.1] - 2026-12-28

- No changes to the plugin. This version is published by the release workflow, so npm shows its provenance: which commit it was built from.

## [0.1.0] - 2026-12-28

- First release. Your agent can ask a strong model of another family to argue against a plan, a design or a conclusion.
- It prefers a GPT model if your session runs on Claude, and the other way round, on another provider when there is one. With nothing else signed in, it may run on your session's own model. You can also name a model.
- It can read, list and search files and run read-only `git` and `gh` commands. It also gets code mode and the tools of every connected MCP server, which run without asking you.
