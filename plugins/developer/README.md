# Developer

A Pi Roam plugin that lets your agent hand one task to a subagent that implements and checks it.

![On the left, someone asks for a feature, and the developer is at work on it in the background. On the right, its report: what changed, in which files, and that the tests passed.](https://raw.githubusercontent.com/diegopetrucci/pi-roam-plugins/main/docs/images/developer.png)

## Install

```bash
pi-roam plugin install npm:pi-roam-developer
```

You can also paste `npm:pi-roam-developer` into **Add plugin** on the Plugins page.

**Using the Mac app?** It [can't install from npm yet](https://github.com/diegopetrucci/pi-roam-plugins/issues/4). Paste `git:github.com/diegopetrucci/pi-roam-plugins@release` into **Add plugin** instead. This installs the whole collection and follows its latest release.

## Use

Ask your agent, for example "have the developer add a `--json` flag, with tests". It can also decide to hand over a task by itself.

The developer works in your session's folder, or in another one if you name it, on your session's model. It implements only that task, runs the checks and reports what it changed. To use another model, name it in your request.

It works in the background, often for some minutes: your agent goes on or ends its turn, and the developer's report reaches it later as a message. A subagent, such as a thread of a project, can ask too and gets the report itself.

## What the subagent can do

It can read files, write and edit them, and run **any command**, without asking you. It also has code mode and the tools of every connected MCP server.

Its write and edit tools refuse files outside the working folder, also when a symbolic link leads there. (A hard link looks like any other file, so it isn't caught.) If you've switched off Pi Roam's own write or edit tool for the session, the developer's is off too. **Commands and MCP tools have no such limit.** It is told to stay in the folder with those too, to leave your uncommitted changes alone, and not to commit, push or publish unless the task says so. Nothing enforces that, so check what it did.

## Good to know

- The subagent sees none of your conversation, only what your agent puts in the task.
- It works in the same folder as your agent, so both can edit the same files. Your agent is told to leave them alone until the report, and a second developer isn't started in that folder meanwhile, nor while you have the first one work on after its report.
- You can watch it work in the session's list of subagents, write to it and stop it there. Changes it already made stay. It is archived once it has reported.
- It has 60 minutes for one task. A failure, a stop and the end of that time are reported too.
- At most six of these subagents work in a session at once, those of the other three plugins included. After five reports in a row that each started another one, your agent has to go on without, until you write.
- It needs Pi Roam's own subagents and code mode to be on.
- **Changed after 0.1.4:** the tool no longer answers with the report. A script of yours that needs it in the call passes `wait: true`, which holds your agent until then.
- To turn it off, or take its write or edit tool away, open **Settings → Agent tools → Developer**.

Adapted from my pi extension [`developer`](https://github.com/diegopetrucci/pi-extensions/tree/main/extensions/developer).
