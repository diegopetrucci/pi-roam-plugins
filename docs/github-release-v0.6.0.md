A new plugin, `context-cap`: on models with a very large context window, Pi now compacts a conversation at about 400,000 tokens instead of near the end of the window.

## Before you update

**Long conversations on large models are compacted much earlier, and this is on after the update.** ([#42](https://github.com/diegopetrucci/pi-roam-plugins/pull/42)) To compact a conversation is to replace its older part with a summary, as Pi already does near the end of a model's window.

- **Where:** in every session and its subagents, also those you already have, on models with a context window clearly larger than 400,000 tokens. Other models aren't affected.
- **When:** it starts in the background at about 384,000 tokens. Pi waits for it only before a request of more than 400,000.
- **A conversation that is already longer than that** is compacted once, before its next answer. Its text goes to the session's model for the summary, so for a very long one that takes a while and costs about as much as an answer without the prompt cache.
- **A compaction can't be undone**, also not by turning the cap off. The original messages stay in the session: you can still read them, and its agent can search them.
- **To change the limit or turn it off:** **Settings → Things → Context cap**. To give one workspace or session its own, press **Override here** in its settings. Agents can't change it. Don't want it at all? Turn the plugin off on the Plugins page.
- **The size under the message box still shows the model's whole window**, such as "312K/1M". The model keeps that window, so answers near the limit aren't cut short.

**It wasn't tried with a real model**, only with scripted ones that have a window of 1,000,000 tokens.

## Highlights

- **`context-cap`** ([#42](https://github.com/diegopetrucci/pi-roam-plugins/pull/42)): see above. With a shorter conversation each request costs less, and agents lose track less often than in very long ones. The limit can be from 200,000 to 750,000 tokens.
- **`scheduler`** ([#41](https://github.com/diegopetrucci/pi-roam-plugins/pull/41)): a scheduled prompt now gives its date in words, such as "Scheduled run, due Thursday, 31 December 2026 at 18:00 (America/New_York, UTC-05:00)." Before, it was `2026-12-31T18:00-05:00[America/New_York]`. If one of your prompts or scripts reads that date, change it.
- **`notify`** ([#41](https://github.com/diegopetrucci/pi-roam-plugins/pull/41)): in its settings, the ntfy topic's address has a line of its own on computers too, so that you can read it in full.
- **Pictures** ([#37](https://github.com/diegopetrucci/pi-roam-plugins/pull/37), [#40](https://github.com/diegopetrucci/pi-roam-plugins/pull/40)): the READMEs of the other seven plugins now show what they look like. For `code-reviewer`, `contrarian`, `developer`, `oracle` and `quote-reply`, that is the only change.
- **Requires** Pi Roam 1.10.0 or a later 1.x, as before.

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

## Install

```bash
pi-roam plugin install npm:pi-roam-plugins
```

To install a single plugin, use its own package instead, such as `npm:pi-roam-context-cap`. Install one or the other: Pi Roam refuses a plugin that two sources provide.

The Mac app [can't install from npm yet](https://github.com/diegopetrucci/pi-roam-plugins/issues/4). Paste `git:github.com/diegopetrucci/pi-roam-plugins@release` into **Add plugin** instead. This follows the latest release.

New here, or coming from v0.3.1 or older? Read "Before you update" in the notes of [v0.2.0](https://github.com/diegopetrucci/pi-roam-plugins/releases/tag/v0.2.0), [v0.3.1](https://github.com/diegopetrucci/pi-roam-plugins/releases/tag/v0.3.1) and [v0.4.0](https://github.com/diegopetrucci/pi-roam-plugins/releases/tag/v0.4.0) too: they say what the subagents may do without asking you, and what notifications show and send.

<!-- prepare-release:packages [["pi-roam-code-reviewer","0.1.4"],["pi-roam-context-cap","0.1.0"],["pi-roam-contrarian","0.1.4"],["pi-roam-developer","0.1.4"],["pi-roam-notify","0.3.1"],["pi-roam-oracle","0.1.4"],["pi-roam-quote-reply","0.1.1"],["pi-roam-scheduler","0.1.4"],["pi-roam-plugins","0.6.0"]] -->
