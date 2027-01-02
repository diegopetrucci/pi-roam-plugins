The oracle, contrarian, code reviewer and developer now work in the background, so your agent no longer stands still while they think. Two plugins are new: `pause-compaction` shortens long conversations with Claude in a pause, and `gnosis` has agents look up and record a project's decisions.

## Before you update

If you have the whole collection, you get both new plugins with this update, and both are **on at once**.

**1. Long conversations with Claude are now compacted when they pause.** ([#47](https://github.com/diegopetrucci/pi-roam-plugins/pull/47), [#50](https://github.com/diegopetrucci/pi-roam-plugins/pull/50)) To compact a conversation is to replace its older part with a summary. Claude keeps a conversation in a cache for a while. Once that has expired, your next message pays for the whole conversation again. `pause-compaction` has the summary written shortly before.

- **Where:** in every session, project thread and other subagent, also those you already have, from 200,000 tokens. One that is longer than that already is compacted in the first pause after its next answer. It works with Claude from Anthropic and through GitHub Copilot. With other models it does nothing.
- **When:** about 4 minutes after the last message. With **Keep cache warm** on for the model provider, as it is at first, it is about half an hour for a session's main conversation. It waits while something runs, a subagent works or a question in your inbox is open, and it compacts only when that should cost less than it saves.
- **A compaction can't be undone.** The agent goes on from the summary and the newest messages. The original messages stay in the conversation: you can still read them, and its agent can search them.
- **What you wrote is copied word for word**, the newest 60,000 characters of it, so a permission you gave isn't reworded. The rest of the summary is in the model's words.
- **To change the size or turn it off:** **Settings → Things → Pause compaction**. To give one workspace or session its own, press **Override here** in its settings. Agents can't change it. The same page counts what the compactions cost and saved.
- **With `context-cap`:** the two work together. This one acts in a pause from 200,000 tokens, the cap in the middle of work at about 400,000.
- **Credit:** it is a fork of [pi-compaction](https://github.com/mitsuhiko/pi-compaction) by **Armin Ronacher** (MIT). It isn't made or supported by him. With his original installed too, this one does nothing.

**2. Agents record decisions in projects that use gnosis, without asking first.** ([#39](https://github.com/diegopetrucci/pi-roam-plugins/pull/39)) [Gnosis](https://github.com/skorokithakis/gnosis), by Stavros Korokithakis, keeps a project's decisions in the repository, in a `.gnosis` folder.

- **Where:** only in projects that have a `.gnosis` folder. Any other project is left alone until you ask an agent to start one.
- **What agents do there:** they search the entries before they change something, and add or correct entries while they work. You see that in the diff. Subagents are told only to read.
- **It needs** the `gn` command, which you install yourself. The plugin isn't by gnosis's author.
- **It uses tokens:** about 4,000 per task in such a project.
- **To turn it off:** **Settings → Agent tools → Gnosis**.

**3. The advisers and the developer no longer answer in the call.** ([#48](https://github.com/diegopetrucci/pi-roam-plugins/pull/48)) If a script of yours uses the report that `oracle__tools__ask`, `contrarian__tools__ask`, `code_reviewer__tools__review` or `developer__tools__implement` returned, add `wait: true` to the call. Otherwise there is nothing to do.

## Highlights

- **`oracle`, `contrarian`, `code-reviewer` and `developer`** ([#48](https://github.com/diegopetrucci/pi-roam-plugins/pull/48), [#49](https://github.com/diegopetrucci/pi-roam-plugins/pull/49)): your agent asks and goes on, or ends its turn, and the report reaches it later as a message. You can write to your agent meanwhile. The threads of a project can ask too, and get the report themselves. You see the adviser in the list of subagents, where you can open it, write to it and stop it. A failure or a stop is reported as well.
- **Ask for them by name when you want one.** Agents are now told when to ask, but still rarely do it by themselves: for the same bug in billing code, one of two runs asked for a review.
- **`notify`** ([#45](https://github.com/diegopetrucci/pi-roam-plugins/pull/45), [#46](https://github.com/diegopetrucci/pi-roam-plugins/pull/46)): a notification's text is cleaner around escaped pipes in tables, linked images, links with unusual addresses, code after underlined headings, and bold or struck text with HTML in it.
- **Requires** Pi Roam 1.10.0 or a later 1.x, as before.

## What was tried, and what wasn't

- **`pause-compaction`** with a real model: one conversation of 132,689 tokens with Claude Opus 5.6, with the size lowered for it. The summary cost $0.056. The next message cost $0.349, instead of about $0.66 (calculated). The agent kept to its permissions and found an older detail by searching. One run can't tell what you will save. Claude through GitHub Copilot wasn't tried.
- **The advisers** with real models: in a session and in a project, with Claude Opus 5.6 asking and GPT-6.3 Astra answering.
- **`gnosis`** with a real model: two short runs with GPT-6.2 Sol. Not tried: a remote machine, Windows, Pi Roam 1.10.0.
- **The update** from v0.6.0 was tried on Pi Roam 1.12.0 only, with scripted models.

## Packages

- `pi-roam-code-reviewer@0.2.0`
- `pi-roam-contrarian@0.2.0`
- `pi-roam-developer@0.2.0`
- `pi-roam-gnosis@0.1.0`
- `pi-roam-notify@0.3.2`
- `pi-roam-oracle@0.2.0`
- `pi-roam-pause-compaction@0.1.0`
- `pi-roam-plugins@0.7.0`

`context-cap` 0.1.0, `quote-reply` 0.1.1 and `scheduler` 0.1.4 have no changes and keep their versions.

## Install

```bash
pi-roam plugin install npm:pi-roam-plugins
```

To install a single plugin, use its own package instead, such as `npm:pi-roam-oracle`. Install one or the other: Pi Roam refuses a plugin that two sources provide.

The Mac app [can't install from npm yet](https://github.com/diegopetrucci/pi-roam-plugins/issues/4). Paste `git:github.com/diegopetrucci/pi-roam-plugins@release` into **Add plugin** instead. This follows the latest release.

Coming from v0.5.0 or older, or new here? Read "Before you update" in the notes of [v0.2.0](https://github.com/diegopetrucci/pi-roam-plugins/releases/tag/v0.2.0), [v0.3.1](https://github.com/diegopetrucci/pi-roam-plugins/releases/tag/v0.3.1), [v0.4.0](https://github.com/diegopetrucci/pi-roam-plugins/releases/tag/v0.4.0) and [v0.6.0](https://github.com/diegopetrucci/pi-roam-plugins/releases/tag/v0.6.0) too: they say what the subagents may do without asking you, what notifications show and send, and when `context-cap` compacts.

<!-- prepare-release:packages [["pi-roam-code-reviewer","0.2.0"],["pi-roam-contrarian","0.2.0"],["pi-roam-developer","0.2.0"],["pi-roam-gnosis","0.1.0"],["pi-roam-notify","0.3.2"],["pi-roam-oracle","0.2.0"],["pi-roam-pause-compaction","0.1.0"],["pi-roam-plugins","0.7.0"]] -->
