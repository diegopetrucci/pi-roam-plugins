# Pause compaction

A Pi Roam plugin that compacts a long conversation when it pauses, shortly before its prompt cache expires.

Claude keeps a conversation in a cache for some minutes. When you come back later, the next message pays for the whole conversation again: about $1.50 for 300,000 tokens with Claude Opus 5.6. This plugin has the older part summarized while the cache is still there, for about $0.16, and the next message then carries the summary instead.

This is a fork of [pi-compaction](https://github.com/mitsuhiko/pi-compaction) by Armin Ronacher, from commit [`cc1227e`](https://github.com/mitsuhiko/pi-compaction/commit/cc1227e1431c48e54c724c940dc567ad70c46662). It isn't made or supported by him.

## Install

```bash
pi-roam plugin install npm:pi-roam-pause-compaction
```

You can also paste `npm:pi-roam-pause-compaction` into **Add plugin** on the Plugins page.

**Using the Mac app?** It [can't install from npm yet](https://github.com/diegopetrucci/pi-roam-plugins/issues/4). Paste `git:github.com/diegopetrucci/pi-roam-plugins@release` into **Add plugin** instead. This installs the whole collection and follows its latest release.

## Use

There is nothing to do. It is on after the install, for conversations of 200,000 tokens and more, project threads and other subagents included. A line in the conversation says when it happened, what it cost and what your next message would have cost without it.

**A compaction can't be undone.** The agent goes on from the summary and the most recent messages. The original messages stay in the conversation, where you can read them and its agent can search them.

To change the size or turn it off, open **Settings → Things → Pause compaction**. To give one workspace or session settings of its own, press **Override here** in its settings. Only people can change them, not agents.

## When it compacts

- **The conversation rests.** Nothing runs or waits in line, none of its subagents works, and no question that waits in your inbox is open. A question in an ordinary answer doesn't hold it back, but stays among the most recent messages.
- **The cache is about to expire.** With Claude that is about 4 minutes after the last message. When **Keep cache warm** is on for the model provider, as it is at first, it is about half an hour for a session's main conversation. With the cache set to one hour, it is 59 minutes.
- **It pays off.** At the prices in Pi's model list, and with an even chance that you go on, it must save more than the summary costs. A model without prices goes by the size alone.

It works with Claude from Anthropic and through GitHub Copilot. Elsewhere Pi doesn't know how long the cache lives, or the plugin doesn't know the format of the requests, and then it does nothing.

## What the summary keeps

- **What you wrote, word for word.** The plugin copies your messages and your answers to questions from the stored conversation, with the question before a short answer. So a permission can't get reworded or grow. A message that was taken out of the conversation stays out. Of a replaced one it gives the new text, which doesn't count as your permission. The newest 60,000 characters fit in. Older messages are listed, for the agent to look up.
- **In a subagent, what the main agent wrote,** in a section of its own. It says that these are an agent's words and no permission from you.
- **The rest in the model's words:** the goal, decisions, open questions, running work with its names and links, and the next steps.

## Is it worth it?

**Settings → Things → Pause compaction** counts the compactions, how many of those conversations went on, what they saved, which tries gave no summary, and how often their agents had to search older messages. Look at it after two weeks or so. Many searches, or few conversations that went on, speak for a larger size or for turning it off.

The amounts are estimates at list prices. With a subscription you don't pay them, but large requests use up its limits faster.

## Good to know

- **Why 200,000 tokens, when [`context-cap`](https://github.com/diegopetrucci/pi-roam-plugins/tree/main/plugins/context-cap) waits for 400,000?** In a pause a summary is cheap and nobody waits for it. The cap acts in the middle of work, where it is dear. The two work together.
- While the cache is warm, compactions that you or Pi start take their summary from it too. At other times Pi makes its own summary, without your exact words. The next one in a pause has them again.
- When Pi couldn't keep the cache warm, for example because the computer slept, the plugin does nothing. Your next message then costs what it costs without the plugin.
- Pi's refreshes of the cache are told by what the conversation spent. In the rare case that a late record of an earlier refresh, or another plugin's spending on the same model, is taken for one, or the clock is set back by about as long as the computer slept, a summary can cost as much as without the cache.
- When the summary fails, nothing is compacted. What the try cost is counted.
- A message that you send while the summary is being written is answered as usual. The summary then replaces the older part once that answer is done.
- A restart of Pi or of the session's process ends the countdown. The next answer starts a new one.
- With Armin Ronacher's original installed too, this plugin does nothing.
