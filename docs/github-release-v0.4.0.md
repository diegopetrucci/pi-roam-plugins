A click on a notification now opens the session it is about. On a Mac, notifications are grouped by session.

## Before you update

**If you use an ntfy topic, more is sent to its server: a link to the session, with your Pi's host name in it.** ([#25](https://github.com/diegopetrucci/pi-roam-plugins/pull/25))

- This is so only if your Pi has a **Public address** (in Global's things) or remote access through Radius. Otherwise there is no link.
- The topic's server, such as ntfy.sh, and anyone who knows the topic can see the link. Opening it still needs signing in to your Pi: the link signs nobody in.
- The link has no switch of its own. **Show the answer** doesn't turn it off. To send none, empty **ntfy topic**.
- Nothing else is new in what is sent. As before, that is the session's name and, unless you turned **Show the answer** off, the start of the agent's answer.

**On a Mac, a click on a notification from before the update may do nothing.** macOS ties a notification to the version of the small app that sent it. New notifications aren't affected.

Coming from v0.2.1 or older? Read "Before you update" in the [v0.3.1 notes](https://github.com/diegopetrucci/pi-roam-plugins/releases/tag/v0.3.1) too: since then, notifications show the start of the agent's answer.

## Highlights

- **A click opens the session, on a Mac** ([#25](https://github.com/diegopetrucci/pi-roam-plugins/pull/25)): the Pi Roam app comes forward and the window in use goes to the session. A message you haven't sent stays as a draft. This is for the Pi's owner, in the Pi Roam app on the computer Pi runs on.
  - The page moves by itself only from Home or a conversation with nothing else open beside it. Any other page stays, so that nothing you typed is lost, and a notice there offers **Open**.
- **A tap opens the session, on your phone** ([#25](https://github.com/diegopetrucci/pi-roam-plugins/pull/25)): in the browser, through the link above. Your phone must be able to reach your Pi's address.
- **Groups on a Mac** ([#25](https://github.com/diegopetrucci/pi-roam-plugins/pull/25)): Notification Center groups notifications by session and keeps about five of each session's newest, instead of only the last one. On an iPhone, all of a topic's notifications stay in one group: the ntfy app decides that.
- **Cleaner text in notifications** ([#29](https://github.com/diegopetrucci/pi-roam-plugins/pull/29)): a link that goes over several lines, or whose address has several brackets, now shows its text only. Its address could show before. Indented code is now left out, like other code blocks.
- **The Mac app can follow releases** ([#28](https://github.com/diegopetrucci/pi-roam-plugins/pull/28)): the `release` branch always has the latest release. See "Install" below.
- **`code-reviewer`, `contrarian`, `developer`, `oracle` and `scheduler`**: no changes. They have a new version only because the install text in their READMEs changed.
- **Requires** Pi Roam 1.10.0 or a later 1.x, as before.

**What was tried:** a real click on a notification in the Pi Roam app on one Mac, which went from Home to the session. **What wasn't:** a tap on a real phone, Linux and Windows.

## Packages

- `pi-roam-code-reviewer@0.1.3`
- `pi-roam-contrarian@0.1.3`
- `pi-roam-developer@0.1.3`
- `pi-roam-notify@0.3.0`
- `pi-roam-oracle@0.1.3`
- `pi-roam-scheduler@0.1.3`
- `pi-roam-plugins@0.4.0`

## Install

```bash
pi-roam plugin install npm:pi-roam-plugins
```

To install a single plugin, use its own package instead, such as `npm:pi-roam-notify`. Install one or the other: Pi Roam refuses a plugin that two sources provide.

The Mac app [can't install from npm yet](https://github.com/diegopetrucci/pi-roam-plugins/issues/4). Paste `git:github.com/diegopetrucci/pi-roam-plugins@release` into **Add plugin** instead. This follows the latest release. If you added it with a version, such as `@v0.3.1`, or without `@release`, remove that source first, then add this one. Your settings stay.

New here? Read "Before you update" in the [v0.2.0 notes](https://github.com/diegopetrucci/pi-roam-plugins/releases/tag/v0.2.0) and the [v0.3.1 notes](https://github.com/diegopetrucci/pi-roam-plugins/releases/tag/v0.3.1) too: they say what the subagents may do without asking you, and what notifications show.

<!-- prepare-release:packages [["pi-roam-code-reviewer","0.1.3"],["pi-roam-contrarian","0.1.3"],["pi-roam-developer","0.1.3"],["pi-roam-notify","0.3.0"],["pi-roam-oracle","0.1.3"],["pi-roam-scheduler","0.1.3"],["pi-roam-plugins","0.4.0"]] -->
