# Code reviewer

A Pi Roam plugin that lets your agent ask a strong model of another family to review a change against its task.

![On the left, a change of one line. On the right, the review of it: the verdict is that it isn't ready, with a major finding that names the line, and a minor one.](https://raw.githubusercontent.com/diegopetrucci/pi-roam-plugins/main/docs/images/code-reviewer.png)

## Install

```bash
pi-roam plugin install npm:pi-roam-code-reviewer
```

You can also paste `npm:pi-roam-code-reviewer` into **Add plugin** on the Plugins page.

**Using the Mac app?** It [can't install from npm yet](https://github.com/diegopetrucci/pi-roam-plugins/issues/4). Paste `git:github.com/diegopetrucci/pi-roam-plugins@release` into **Add plugin** instead. This installs the whole collection and follows its latest release.

## Use

Ask your agent, for example "get a code review of my uncommitted changes" or "get PR 12 reviewed". It can also decide to ask by itself.

The review checks that the change does what the task says, then looks for bugs, security problems, needless complexity and missing tests. If your session runs on a Claude model, a GPT model reviews, and the other way round. With only one of them signed in, the strongest model there is reviews. To use another model, name it in your request.

## What the subagent can do

It can read files, search and list them, and run read-only `git` and `gh` commands. It can't edit files or run other commands.

It also has code mode and the tools of **every connected MCP server**. Those run without asking you, and some can change things. The subagent is told to use them only to gather evidence, but nothing enforces that.

## Good to know

- The subagent sees none of your conversation, only what your agent puts in the task.
- It works in your session's folder, or in another one if you name it.
- You can watch it work in the session's list of subagents. It is archived once it has answered.
- It needs Pi Roam's own subagents and code mode to be on.
- If your account can't use the chosen model, the next best one is tried, up to three.
- To turn it off, or take one of its tools away, open **Settings → Agent tools → Code reviewer**.

Adapted from my pi extension [`code-reviewer`](https://github.com/diegopetrucci/pi-extensions/tree/main/extensions/code-reviewer).
