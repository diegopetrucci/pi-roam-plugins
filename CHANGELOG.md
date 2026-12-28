# Changelog

Notable user-facing changes to this package are listed here, newest first.

## [0.2.1] - 2026-12-28

- No changes to the plugins. [`code-reviewer`](./plugins/code-reviewer), [`contrarian`](./plugins/contrarian), [`developer`](./plugins/developer), [`notify`](./plugins/notify) and [`oracle`](./plugins/oracle) 0.1.1 are published by the release workflow, so npm shows their provenance.

## [0.2.0] - 2026-12-28

- New: [`oracle`](./plugins/oracle) 0.1.0 asks a strong model of another family for a second opinion.
- New: [`contrarian`](./plugins/contrarian) 0.1.0 asks one to argue against a plan, a design or a conclusion.
- New: [`code-reviewer`](./plugins/code-reviewer) 0.1.0 asks one to review a change against its task.
- New: [`developer`](./plugins/developer) 0.1.0 hands one task to a subagent that implements and checks it.
- New: [`notify`](./plugins/notify) 0.1.0 notifies you when an agent finishes, on your computer or your phone.
- All of them are on once the collection is installed or updated. The four subagents work without asking you: read what each can do first.
- [`scheduler`](./plugins/scheduler) 0.1.1: README only.

## [0.1.0] - 2026-12-25

- First release, with one plugin: [`scheduler`](./plugins/scheduler) 0.1.0, which sends a prompt to a session's agent at a set time.
