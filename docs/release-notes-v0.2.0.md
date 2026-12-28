# Release notes — v0.2.0

## Public title

**Second opinions, code review, a developer and notifications for Pi Roam**

## Highlights

- **`oracle`, `contrarian` and `code-reviewer`** ([#6](https://github.com/diegopetrucci/pi-roam-plugins/pull/6), [#7](https://github.com/diegopetrucci/pi-roam-plugins/pull/7)): your agent can ask a strong model of another family for a second opinion, for the case against a plan, or for a review of a change. They prefer GPT if your session runs on Claude, and the other way round, on another provider when there is one. They can read files and run read-only `git` and `gh` commands.
- **`developer`** ([#6](https://github.com/diegopetrucci/pi-roam-plugins/pull/6), [#12](https://github.com/diegopetrucci/pi-roam-plugins/pull/12)): hands one task to a subagent that implements it, runs the checks and reports. Its write and edit tools refuse files outside its working folder.
- **`notify`** ([#10](https://github.com/diegopetrucci/pi-roam-plugins/pull/10), [#11](https://github.com/diegopetrucci/pi-roam-plugins/pull/11)): shows a desktop notification on the computer Pi runs on when a session's agent finishes or fails. You can add a sound, and your phone through [ntfy](https://ntfy.sh).
- **`scheduler`**: README only.
- **Requires** Pi Roam 1.10.0 or a later 1.x.

## Packaging

- `pi-roam-code-reviewer@0.1.0`
- `pi-roam-contrarian@0.1.0`
- `pi-roam-developer@0.1.0`
- `pi-roam-notify@0.1.0`
- `pi-roam-oracle@0.1.0`
- `pi-roam-scheduler@0.1.1`
- `pi-roam-plugins@0.2.0`

## Validation

Recorded in `docs/publish-checklist-v0.2.0.md`.

<!-- prepare-release:packages [["pi-roam-code-reviewer","0.1.0"],["pi-roam-contrarian","0.1.0"],["pi-roam-developer","0.1.0"],["pi-roam-notify","0.1.0"],["pi-roam-oracle","0.1.0"],["pi-roam-scheduler","0.1.1"],["pi-roam-plugins","0.2.0"]] -->
