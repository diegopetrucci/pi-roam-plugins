# Changelog

Notable user-facing changes to this package are listed here, newest first.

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
