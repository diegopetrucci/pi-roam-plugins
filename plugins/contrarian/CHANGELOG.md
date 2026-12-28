# Changelog

Notable user-facing changes to this package are listed here, newest first.

## [0.1.1] - 2026-12-28

- No changes to the plugin. This version is published by the release workflow, so npm shows its provenance: which commit it was built from.

## [0.1.0] - 2026-12-28

- First release. Your agent can ask a strong model of another family to argue against a plan, a design or a conclusion.
- It prefers a GPT model if your session runs on Claude, and the other way round, on another provider when there is one. With nothing else signed in, it may run on your session's own model. You can also name a model.
- It can read, list and search files and run read-only `git` and `gh` commands. It also gets code mode and the tools of every connected MCP server, which run without asking you.
