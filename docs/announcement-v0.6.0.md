# Announcement drafts — v0.6.0

## Short

Draft for publication only after the packages are verified on npm:

pi-roam-plugins 0.6.0 has a new plugin, `context-cap`: on models with a very large context window, Pi compacts a conversation at about 400,000 tokens instead of near the end of the window. Before you update: it is on right away, for every session and its subagents, also those you already have, and a compaction can't be undone. Change the limit or turn it off in Settings → Things → Context cap. It wasn't tried with a real model yet.

`pi-roam plugin install npm:pi-roam-plugins`, or only this one: `pi-roam plugin install npm:pi-roam-context-cap`

## Packages

- `pi-roam-code-reviewer@0.1.4`
- `pi-roam-context-cap@0.1.0`
- `pi-roam-contrarian@0.1.4`
- `pi-roam-developer@0.1.4`
- `pi-roam-notify@0.3.1`
- `pi-roam-oracle@0.1.4`
- `pi-roam-quote-reply@0.1.1`
- `pi-roam-scheduler@0.1.4`
- `pi-roam-plugins@0.6.0`

<!-- prepare-release:packages [["pi-roam-code-reviewer","0.1.4"],["pi-roam-context-cap","0.1.0"],["pi-roam-contrarian","0.1.4"],["pi-roam-developer","0.1.4"],["pi-roam-notify","0.3.1"],["pi-roam-oracle","0.1.4"],["pi-roam-quote-reply","0.1.1"],["pi-roam-scheduler","0.1.4"],["pi-roam-plugins","0.6.0"]] -->
