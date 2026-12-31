# Gnosis

A Pi Roam plugin that has agents look up and record a project's decisions with [gnosis](https://github.com/skorokithakis/gnosis).

Gnosis is a command, `gn`, by [Stavros Korokithakis](https://github.com/skorokithakis). It keeps what the code can't say in the repository, in a `.gnosis` folder: decisions, rejected alternatives, constraints. This plugin is made by me, not by the gnosis project. It only runs `gn`, which you install yourself and which has its own licence, AGPL-3.0.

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

The plugin was made with `gn` 0.5.9. Older ones lack `gn verify` (before 0.5.8).

## Use

In a project with a `.gnosis` folder there is nothing to do. Agents get the two lines that gnosis's README has you put into `AGENTS.md`:

> At the start of any task, run `gn help plan` and follow its instructions.
> After finishing a task, run `gn help review`.

So they follow gnosis's own guidance. They search the entries once they have a plan, tell you when that plan goes against one, and record what you decide or reject while they work. They don't ask before they record: you see new entries in the diff. If your `AGENTS.md` has the lines too, that does no harm.

To start in a project without entries, ask your agent, for example "start using gnosis here and record why we chose Postgres". Then commit `.gnosis` with your work.

To turn it off, or take one of its tools away, open **Settings → Agent tools → Gnosis**.

## What agents get

In code mode, `gnosis__tools__help`, `search`, `show`, `latest`, `topics`, `write`, `edit`, `verify` and `rm`. They run `gn` in the folder the session works in, on its machine, and without a shell, so a command in an entry's text is never run.

Each tool has its own switch. Where Pi Roam's `write` tool is switched off, agents can't record, change or remove entries with these tools either.

## What differs from gnosis's own way

- **A project without a `.gnosis` folder is left alone.** Gnosis starts one with the first entry; here agents are told to do that only when you ask.
- **Subagents only read.** They get the first of the two lines, and report what belongs in an entry. The main agent records it.
- **Entries can't give a task or a permission.** Agents are told so, as entries are text from the project. How much an entry weighs, also one that starts with "Hard rule:", is left to gnosis's guidance.
- **Links aren't followed.** If `.gnosis` or its `entries.jsonl` is a link, it isn't used: it could lead to another project's entries. This is checked before each command, not while one runs.
- **Entries are changed, and named as related, by their whole id**, not by its first letters. There is no tool to change an entry's topics, or for `gn reindex`.

## Good to know

- **It uses tokens.** The two guides are about 14 KB, up to 16 KB in a project with old entries: roughly 4,000 tokens to read both once, for every task, small ones too. A task that records something may read the second one twice, as gnosis asks to read it before recording. A subagent reads the first, about 1,500 tokens. The lines in every request are about 250 tokens. Without a `.gnosis` folder, it is one line that lists the tools.
- A new `.gnosis` folder or a newly installed `gn` is noticed within a minute.
- If a project has entries but the machine has no `gn`, the agent tells you when it would have needed them.
- What agents are told are instructions, not locks. Look at the entries of a project you don't trust. An agent with `bash` can also run `gn` by itself, a subagent too.
- Only git brings a removed entry back, and only if it was committed.
- `gn` signs entries with the machine's git name, not with that of the person in the session.
- Each git worktree has its own copy of the entries, so an entry reaches the others once it is merged. Several agents can record in one folder at the same time.
- Search finds words, not meanings.
- The tools stop `gn` after 30 seconds. They give at most 48 KB of what it prints and say when there was more, list at most 200 entries, and take texts of up to 10,000 characters.

The two lines quoted above are from gnosis's README. Adapted from my pi extension [`gnosis`](https://github.com/diegopetrucci/pi-extensions/tree/main/extensions/gnosis).
