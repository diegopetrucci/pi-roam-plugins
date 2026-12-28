The same plugins as v0.2.0, published by the release workflow.

## Highlights

- **No changes to any plugin.** If you have v0.2.0, you don't need to update.
- `code-reviewer`, `contrarian`, `developer`, `notify` and `oracle` were first published by hand. These versions come from the release workflow, so npm shows their provenance: which commit they were built from.

## Packages

- `pi-roam-code-reviewer@0.1.1`
- `pi-roam-contrarian@0.1.1`
- `pi-roam-developer@0.1.1`
- `pi-roam-notify@0.1.1`
- `pi-roam-oracle@0.1.1`
- `pi-roam-plugins@0.2.1`

## Install

```bash
pi-roam plugin install npm:pi-roam-plugins
```

To install a single plugin, use its own package instead, such as `npm:pi-roam-oracle`. Install one or the other: Pi Roam refuses a plugin that two sources provide.

The Mac app [can't install from npm yet](https://github.com/diegopetrucci/pi-roam-plugins/issues/4). Paste `git:github.com/diegopetrucci/pi-roam-plugins@v0.2.1` into **Add plugin** instead. That stays on v0.2.1; without `@v0.2.1` it follows `main`.

New here? Read "Before you update" in the [v0.2.0 notes](https://github.com/diegopetrucci/pi-roam-plugins/releases/tag/v0.2.0) first: it says what the subagents may do without asking you.

<!-- prepare-release:packages [["pi-roam-code-reviewer","0.1.1"],["pi-roam-contrarian","0.1.1"],["pi-roam-developer","0.1.1"],["pi-roam-notify","0.1.1"],["pi-roam-oracle","0.1.1"],["pi-roam-plugins","0.2.1"]] -->
