Five new plugins: three that ask another model for its opinion, one that implements tasks, and one that notifies you when an agent finishes.

## Highlights

- **`oracle`, `contrarian` and `code-reviewer`** ([#6](https://github.com/diegopetrucci/pi-roam-plugins/pull/6), [#7](https://github.com/diegopetrucci/pi-roam-plugins/pull/7)): your agent can ask a strong model of another family for a second opinion, for the case against a plan, or for a review of a change. They prefer GPT if your session runs on Claude, and the other way round, on another provider when there is one. They can read files and run read-only `git` and `gh` commands.
- **`developer`** ([#6](https://github.com/diegopetrucci/pi-roam-plugins/pull/6), [#12](https://github.com/diegopetrucci/pi-roam-plugins/pull/12)): hands one task to a subagent that implements it, runs the checks and reports. Its write and edit tools refuse files outside its working folder.
- **`notify`** ([#10](https://github.com/diegopetrucci/pi-roam-plugins/pull/10), [#11](https://github.com/diegopetrucci/pi-roam-plugins/pull/11)): shows a desktop notification on the computer Pi runs on when a session's agent finishes or fails. You can add a sound, and your phone through [ntfy](https://ntfy.sh).
- **`scheduler`**: README only.
- **Requires** Pi Roam 1.10.0 or a later 1.x.

## Before you update

- **All plugins in the collection are on** once it is installed or updated. Switch off those you don't want on the Plugins page, or install single plugins.
- **The subagents act without asking you**, and your agent can start them by itself. All four can use the tools of every connected MCP server, also those that change things, and `developer` can run any command, also outside its folder. Each README says what its subagent can do.
- They use your models' tokens, and may send your task and files to another provider than your session's.
- `notify` covers every session, also private ones. A notification shows the session's name, which can be the start of your first message. Change what it does in **Notifications**, in Global's things.

## Packages

- `pi-roam-code-reviewer@0.1.0`
- `pi-roam-contrarian@0.1.0`
- `pi-roam-developer@0.1.0`
- `pi-roam-notify@0.1.0`
- `pi-roam-oracle@0.1.0`
- `pi-roam-scheduler@0.1.1`
- `pi-roam-plugins@0.2.0`

## Install

```bash
pi-roam plugin install npm:pi-roam-plugins
```

To install a single plugin, use its own package instead, such as `npm:pi-roam-oracle`. Install one or the other: Pi Roam refuses a plugin that two sources provide.

The Mac app [can't install from npm yet](https://github.com/diegopetrucci/pi-roam-plugins/issues/4). Paste `git:github.com/diegopetrucci/pi-roam-plugins@v0.2.0` into **Add plugin** instead. That stays on v0.2.0; without `@v0.2.0` it follows `main`.

<!-- prepare-release:packages [["pi-roam-code-reviewer","0.1.0"],["pi-roam-contrarian","0.1.0"],["pi-roam-developer","0.1.0"],["pi-roam-notify","0.1.0"],["pi-roam-oracle","0.1.0"],["pi-roam-scheduler","0.1.1"],["pi-roam-plugins","0.2.0"]] -->
