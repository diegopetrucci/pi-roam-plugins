# Context cap

A Pi Roam plugin that compacts conversations on models with a very large context window as if it were 350,000 tokens.

Some models take a million tokens. Pi then only compacts a conversation (replaces its older part with a summary) near the end of that window. Until then every request carries the whole conversation: it costs more, and agents lose track in very long ones.

## Install

```bash
pi-roam plugin install npm:pi-roam-context-cap
```

You can also paste `npm:pi-roam-context-cap` into **Add plugin** on the Plugins page.

**Using the Mac app?** It [can't install from npm yet](https://github.com/diegopetrucci/pi-roam-plugins/issues/4). Paste `git:github.com/diegopetrucci/pi-roam-plugins@release` into **Add plugin** instead. This installs the whole collection and follows its latest release.

## Use

There is nothing to do. The cap is on after the install, for every session and its subagents, also for those you already have.

To change the limit or turn the cap off, open **Context cap** in the settings. In a workspace or session, **Override here** gives that place a cap of its own. Only people can change it, not agents.

## Good to know

- **Pi starts a little before the limit**, as it does with any window. With 350,000 tokens it starts compacting in the background at about 300,000, and waits for it before the next request at about 334,000.
- **A conversation that is already longer** is compacted once, before its next answer. Pi sends its text to the session's model for the summary, so for a very long one that request takes a while and costs about as much as an answer without the prompt cache.
- **Models with a smaller window aren't affected.** That includes a window you made smaller yourself, in the model provider's settings.
- **The model keeps its whole window.** The plugin changes when Pi compacts, not how large Pi thinks the model is. So answers and thinking aren't cut short near the limit. The size shown under a message is also still the model's own, such as "312K/1M".
- A conversation on a large model that had compaction turned off for itself stays that way. A threshold set for one conversation and one model also goes first. Pi Roam has no page for either: only other plugins set them.
- Only one plugin can set when Pi compacts. If another one does too, Pi Roam uses the first by name and reports the other.
- When you turn the cap off or remove the plugin, Pi goes back to each model's own window from the next request. Conversations that were compacted stay so.

Adapted from my pi extension [`context-cap`](https://github.com/diegopetrucci/pi-extensions/tree/main/extensions/context-cap).
