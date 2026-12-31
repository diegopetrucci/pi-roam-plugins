A new plugin, `quote-reply`: select part of an answer, press **Reply**, and it is in your message as a quote.

## Highlights

- **`quote-reply`** ([#32](https://github.com/diegopetrucci/pi-roam-plugins/pull/32)): select text in an answer and press **Reply**. The text goes to the end of your message as a quote, and you write your reply below it. Nothing is sent until you send it.
  - You can quote several passages in one message, each with its own reply.
  - The agent gets Markdown quotes: lists, tables, code blocks and formulas keep their form. A code block loses its language.
  - It works with a mouse and on a phone, and also for messages from other agents.
- To quote a whole answer you don't need this plugin: Pi Roam has its own **Quote** button below an answer. `quote-reply` is for a part of one.
- **The other six plugins** have no changes and keep their versions.
- **Requires** Pi Roam 1.10.0 or a later 1.x, as before.

## Good to know

- **It is on after the update.** To turn it off, use the Plugins page.
- **An update of Pi Roam may stop Reply from showing.** Pi Roam has no official way to tell which answer a selection is in, so the plugin depends on two internal marks of its page. If they change, **Reply** no longer shows until the plugin is updated. Nothing else is affected.

**What was tried:** on one iPhone, in Safari: quoting a passage, quoting a list (which becomes a chip in the message), and moving the ends of a selection some time after making it. Automated tests in Chrome, and an earlier version in WebKit, the engine of Safari and the Mac app. **What wasn't:** code blocks and tables on a phone, the Mac app itself, Android, and Pi Roam 1.10.0.

## Packages

- `pi-roam-quote-reply@0.1.0`
- `pi-roam-plugins@0.5.0`

## Install

```bash
pi-roam plugin install npm:pi-roam-plugins
```

To install only this plugin, use `npm:pi-roam-quote-reply` instead. Install one or the other: Pi Roam refuses a plugin that two sources provide.

The Mac app [can't install from npm yet](https://github.com/diegopetrucci/pi-roam-plugins/issues/4). Paste `git:github.com/diegopetrucci/pi-roam-plugins@release` into **Add plugin** instead. This follows the latest release.

New here, or coming from v0.3.1 or older? Read "Before you update" in the notes of [v0.2.0](https://github.com/diegopetrucci/pi-roam-plugins/releases/tag/v0.2.0), [v0.3.1](https://github.com/diegopetrucci/pi-roam-plugins/releases/tag/v0.3.1) and [v0.4.0](https://github.com/diegopetrucci/pi-roam-plugins/releases/tag/v0.4.0) too: they say what the subagents may do without asking you, and what notifications show and send.

<!-- prepare-release:packages [["pi-roam-quote-reply","0.1.0"],["pi-roam-plugins","0.5.0"]] -->
