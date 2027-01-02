# Announcement drafts — v0.7.0

## Short

Draft for publication only after the packages are verified on npm:

pi-roam-plugins 0.7.0: the oracle, contrarian, code reviewer and developer now work in the background, so your agent goes on while they think. Two new plugins are on right after the update. `pause-compaction` compacts conversations with Claude of 200,000 tokens and more in a pause, before the prompt cache expires; a compaction can't be undone, and you turn it off in Settings → Things → Pause compaction. It is a fork of pi-compaction by Armin Ronacher. `gnosis` has agents look up and record decisions in projects with a `.gnosis` folder, without asking first; you turn it off in Settings → Agent tools → Gnosis.

`pi-roam plugin install npm:pi-roam-plugins`

## Packages

- `pi-roam-code-reviewer@0.2.0`
- `pi-roam-contrarian@0.2.0`
- `pi-roam-developer@0.2.0`
- `pi-roam-gnosis@0.1.0`
- `pi-roam-notify@0.3.2`
- `pi-roam-oracle@0.2.0`
- `pi-roam-pause-compaction@0.1.0`
- `pi-roam-plugins@0.7.0`

<!-- prepare-release:packages [["pi-roam-code-reviewer","0.2.0"],["pi-roam-contrarian","0.2.0"],["pi-roam-developer","0.2.0"],["pi-roam-gnosis","0.1.0"],["pi-roam-notify","0.3.2"],["pi-roam-oracle","0.2.0"],["pi-roam-pause-compaction","0.1.0"],["pi-roam-plugins","0.7.0"]] -->
