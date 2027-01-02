# Changelog

Notable user-facing changes to this package are listed here, newest first.

## [0.7.0] - 2027-01-02

- New: [`pause-compaction`](./plugins/pause-compaction) 0.1.0. **When a conversation with Claude of 200,000 tokens or more pauses, Pi now compacts it shortly before its prompt cache expires. This is on after the update, for every session, project thread and other subagent, also those you already have.** A compaction can't be undone. Change the size or turn it off in **Settings → Things → Pause compaction**. A fork of [pi-compaction](https://github.com/mitsuhiko/pi-compaction) by Armin Ronacher.
- New: [`gnosis`](./plugins/gnosis) 0.1.0. In a project with a `.gnosis` folder, agents look up its decisions and **record new ones without asking first**. This is on after the update too. Other projects are left alone. Needs the `gn` command. Turn it off in **Settings → Agent tools → Gnosis**.
- **Changed:** [`code-reviewer`](./plugins/code-reviewer), [`contrarian`](./plugins/contrarian), [`developer`](./plugins/developer) and [`oracle`](./plugins/oracle) 0.2.0 work in the background. Their report reaches your agent later as a message, also in a project's threads. A script of yours that needs the report in the call passes `wait: true`.
- [`notify`](./plugins/notify) 0.3.2: cleaner text around escaped pipes in tables, linked images, unusual links, and code after underlined headings.

## [0.6.0] - 2027-01-01

- New: [`context-cap`](./plugins/context-cap) 0.1.0. **On models with a larger context window, Pi now compacts a conversation at about 400,000 tokens. This is on after the update, for every session and its subagents, also those you already have.** A compaction can't be undone. Change the limit or turn it off in **Settings → Things → Context cap**.
- [`scheduler`](./plugins/scheduler) 0.1.4: scheduled prompts give their date in words, such as "Thursday, 31 December 2026 at 21:45 (Europe/Berlin, UTC+01:00)".
- [`notify`](./plugins/notify) 0.3.1: the ntfy topic's address has a line of its own on computers too, so that it can be read in full.
- [`code-reviewer`](./plugins/code-reviewer), [`contrarian`](./plugins/contrarian), [`developer`](./plugins/developer) and [`oracle`](./plugins/oracle) 0.1.4, and [`quote-reply`](./plugins/quote-reply) 0.1.1: no changes to the plugins. Their READMEs now show a picture.

## [0.5.0] - 2026-12-31

- New: [`quote-reply`](./plugins/quote-reply) 0.1.0 quotes part of an answer. Select the text and press **Reply**: it goes into your message as a quote, and you write your reply below it.
- It is on once the collection is installed or updated. A later version of Pi Roam may stop **Reply** from showing until the plugin is updated; nothing else is affected.
- The other six plugins have no changes and keep their versions.

## [0.4.0] - 2026-12-31

- [`notify`](./plugins/notify) 0.3.0: **a click on a notification opens its session**, on a Mac in the Pi Roam app and on your phone in the browser. On a Mac, notifications are grouped by session.
- `notify` with ntfy: **if your Pi has a public address or remote access through Radius, each notification now carries a link to the session, with your Pi's host name in it.** The topic's server and anyone who knows the topic can see it. Opening the link still needs signing in.
- `notify` on a Mac: after the update, a click on a notification from before it may do nothing.
- `notify`: a notification no longer shows the address of a link that goes over several lines or has several brackets, nor indented code.
- The Mac app can now follow the latest release: install `git:github.com/diegopetrucci/pi-roam-plugins@release`.
- [`code-reviewer`](./plugins/code-reviewer), [`contrarian`](./plugins/contrarian), [`developer`](./plugins/developer), [`oracle`](./plugins/oracle) and [`scheduler`](./plugins/scheduler) 0.1.3: only their READMEs changed, for that install.

## [0.3.1] - 2026-12-29

- [`notify`](./plugins/notify) 0.2.1: on macOS, a click on a notification no longer makes macOS show an alert that "Pi.app" was prevented from modifying apps on your Mac.
- 0.3.0 was never published to npm. Coming from 0.2.1, read its changes below too: `notify` now shows the start of the agent's answer, also through ntfy, and makes a small app on macOS.

## [0.3.0] - 2026-12-29

- [`notify`](./plugins/notify) 0.2.0: **notifications now show the start of the agent's last answer, for everyone.** This is on after the update, also if you already use an ntfy topic: the ntfy server and anyone who knows the topic can then read the start of each answer. To stop this, turn off **Show the answer** in **Notifications**, in Global's things. A Private session never shows its answer.
- `notify` on macOS: **the plugin now makes a small app called Pi on your Mac**, so that notifications have Pi's icon. macOS asks once whether "Pi" may send notifications. Unless you allow it, they come from Script Editor, as before.
- `notify` also shows whether a session finished or failed, on macOS, ntfy and Linux, and its **ntfy topic** field is readable on a phone.
- [`scheduler`](./plugins/scheduler) 0.1.2: schedules no longer stop when the computer's clock is set back while a prompt is being sent.
- [`code-reviewer`](./plugins/code-reviewer), [`contrarian`](./plugins/contrarian), [`developer`](./plugins/developer) and [`oracle`](./plugins/oracle) 0.1.2: no changes to the plugins.

## [0.2.1] - 2026-12-28

- No changes to the plugins. [`code-reviewer`](./plugins/code-reviewer), [`contrarian`](./plugins/contrarian), [`developer`](./plugins/developer), [`notify`](./plugins/notify) and [`oracle`](./plugins/oracle) 0.1.1 are published by the release workflow, so npm shows their provenance.

## [0.2.0] - 2026-12-28

- New: [`oracle`](./plugins/oracle) 0.1.0 asks a strong model of another family for a second opinion.
- New: [`contrarian`](./plugins/contrarian) 0.1.0 asks one to argue against a plan, a design or a conclusion.
- New: [`code-reviewer`](./plugins/code-reviewer) 0.1.0 asks one to review a change against its task.
- New: [`developer`](./plugins/developer) 0.1.0 hands one task to a subagent that implements and checks it.
- New: [`notify`](./plugins/notify) 0.1.0 notifies you when an agent finishes, on your computer or your phone.
- All of them are on once the collection is installed or updated. The four subagents work without asking you: read what each can do first.
- [`scheduler`](./plugins/scheduler) 0.1.1: README only.

## [0.1.0] - 2026-12-25

- First release, with one plugin: [`scheduler`](./plugins/scheduler) 0.1.0, which sends a prompt to a session's agent at a set time.
