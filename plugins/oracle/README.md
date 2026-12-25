# Oracle

A Pi Roam plugin that lets your agent ask the strongest model of its own provider for a second opinion.

## Install

```bash
pi-roam plugin install npm:pi-roam-oracle
```

You can also paste `npm:pi-roam-oracle` into **Add plugin** on the Plugins page.

**Using the Mac app?** It [can't install from npm yet](https://github.com/diegopetrucci/pi-roam-plugins/issues/4). Paste `git:github.com/diegopetrucci/pi-roam-plugins` into **Add plugin** instead. This installs the whole collection and follows `main`, so you may get changes before they are released.

## Use

Ask your agent, for example "ask the oracle why this test is flaky". It can also decide to ask by itself.

The oracle runs on the strongest model of the provider your session uses. To use another model, name it in your request.

## What the subagent can do

It can read files, search and list them, and run read-only `git` and `gh` commands. It can't edit files or run other commands.

It also has code mode and the tools of **every connected MCP server**. Those run without asking you, and some can change things. The subagent is told to use them only to gather evidence, but nothing enforces that.

## Good to know

- The subagent sees none of your conversation, only what your agent puts in the task.
- You can watch it work in the session's list of subagents. It is archived once it has answered.
- It needs Pi Roam's own subagents and code mode to be on.
- If your account can't use the chosen model, the next best one is tried, up to three.
- To turn it off, or take one of its tools away, open **Settings → Agent tools → Oracle**.

Adapted from my pi extension [`oracle`](https://github.com/diegopetrucci/pi-extensions/tree/main/extensions/oracle).
