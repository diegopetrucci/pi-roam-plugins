# Gnosis

A Pi Roam plugin that has agents look up and record a project's decisions with [gnosis](https://github.com/skorokithakis/gnosis).

Gnosis is a command, `gn`, by [Stavros Korokithakis](https://github.com/skorokithakis). It keeps what the code can't say in the repository, in a `.gnosis` folder: decisions, rejected alternatives, constraints. This plugin is made by me, not by the gnosis project.

## Install

```bash
pi-roam plugin install npm:pi-roam-gnosis
```

You can also paste `npm:pi-roam-gnosis` into **Add plugin** on the Plugins page.

**Using the Mac app?** It [can't install from npm yet](https://github.com/diegopetrucci/pi-roam-plugins/issues/4). Paste `git:github.com/diegopetrucci/pi-roam-plugins@release` into **Add plugin** instead. This installs the whole collection and follows its latest release.

The plugin doesn't install `gn`. [Install it](https://github.com/skorokithakis/gnosis#installation) on each machine your sessions work on; on macOS:

```bash
brew install --cask skorokithakis/tap/gnosis
```

## Use

In a project with a `.gnosis` folder there is nothing to do. Agents are told to:

- search the entries once they have a plan, before they change anything;
- tell you when their plan goes against an entry, and ask you first if that entry starts with "Hard rule:";
- record what you decide, reject or explain, when neither code nor docs will show it.

To start in a project without entries, ask your agent, for example "start using gnosis here and record why we chose Postgres". Then commit `.gnosis` with your work.

To turn it off, or take one of its tools away, open **Settings → Agent tools → Gnosis**.

## What agents get

In code mode, `gnosis__tools__search`, `show`, `latest`, `topics` and `write`. They run `gn` in the folder the session works in, on its machine, and without a shell, so a command in an entry's text is never run.

- **Only the main agent records entries.** Subagents can read them.
- **There is no tool to change or remove an entry.** A new entry can say what it replaces. For the rest, use `gn edit` and `gn rm` yourself.
- **Where Pi Roam's `write` tool is switched off**, agents can't record entries either.

## Good to know

- Without a `.gnosis` folder, agents get one line that lists the tools, as with every plugin that has some. With one, they get about 250 tokens of instructions; less if your `AGENTS.md` already says when to run `gn`.
- A new `.gnosis` folder or a newly installed `gn` is noticed within a minute.
- If a project has entries but the machine has no `gn`, the agent tells you when it would have needed them.
- Entries are text from the project. Agents are told that they give no task and no permission, but nothing enforces that. Look at the entries of a project you don't trust.
- An agent with `bash` can also run `gn` by itself, including `gn rm`.
- `gn` signs entries with the machine's git name, not with that of the person in the session.
- Each git worktree has its own copy of the entries, so an entry reaches the others once it is merged. Several agents can record in one folder at the same time.
- Search finds words, not meanings.

Adapted from my pi extension [`gnosis`](https://github.com/diegopetrucci/pi-extensions/tree/main/extensions/gnosis).
