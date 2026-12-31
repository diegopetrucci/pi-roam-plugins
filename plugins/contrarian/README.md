# Contrarian

A Pi Roam plugin that lets your agent ask a strong model of another family to argue against a plan, a design or a conclusion.

![Someone tells the agent a plan and asks for the contrarian. The answer has the strongest case against the plan, a table of objections that says which were confirmed and in which line of code, and a changed plan.](https://raw.githubusercontent.com/diegopetrucci/pi-roam-plugins/main/docs/images/contrarian.png)

## Install

```bash
pi-roam plugin install npm:pi-roam-contrarian
```

You can also paste `npm:pi-roam-contrarian` into **Add plugin** on the Plugins page.

**Using the Mac app?** It [can't install from npm yet](https://github.com/diegopetrucci/pi-roam-plugins/issues/4). Paste `git:github.com/diegopetrucci/pi-roam-plugins@release` into **Add plugin** instead. This installs the whole collection and follows its latest release.

## Use

Ask your agent, for example "ask the contrarian about this migration plan". It can also decide to ask by itself.

The contrarian makes the strongest case against what you are about to do, and says which objections it could confirm. If your session runs on a Claude model it uses a GPT model, and the other way round. With only one of them signed in, it uses the strongest model there is. To use another model, name it in your request.

## What the subagent can do

It can read files, search and list them, and run read-only `git` and `gh` commands. It can't edit files or run other commands.

It also has code mode and the tools of **every connected MCP server**. Those run without asking you, and some can change things. The subagent is told to use them only to gather evidence, but nothing enforces that.

## Good to know

- The subagent sees none of your conversation, only what your agent puts in the task.
- It works in your session's folder, or in another one if you name it.
- You can watch it work in the session's list of subagents. It is archived once it has answered.
- It needs Pi Roam's own subagents and code mode to be on.
- If your account can't use the chosen model, the next best one is tried, up to three.
- To turn it off, or take one of its tools away, open **Settings → Agent tools → Contrarian**.

Adapted from my pi extension [`contrarian`](https://github.com/diegopetrucci/pi-extensions/tree/main/extensions/contrarian).
