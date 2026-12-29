Notifications now show the start of the agent's answer, and on macOS they have Pi's icon. `scheduler` has a fix.

v0.3.0 was never published to npm: a click on a macOS notification could raise a security alert, which is fixed here. These notes cover everything since v0.2.1.

## Before you update

**Notifications will show the start of the agent's answer, for everyone.** ([#22](https://github.com/diegopetrucci/pi-roam-plugins/pull/22))

- This is on after the update, also if you already use an ntfy topic. The start of each answer then goes through the topic's server, such as ntfy.sh. The server and anyone who knows the topic can read it.
- To stop this, turn off **Show the answer** in **Notifications**, in Global's things. Only Admins of Global can. Notifications then say "Ready for input" again. As before, their title is the session's name, which can be the start of your first message.
- The switch only exists after the update. To send no answer at all to ntfy, empty **ntfy topic** before you update, turn the switch off after it, then enter the topic again.
- A Private session, or one in a Private workspace, never shows its answer. Sessions aren't Private at first.
- Desktop notifications show the answer too, and may appear on the lock screen of the computer Pi runs on.

**On macOS, the plugin makes a small app called Pi, and macOS asks once whether "Pi" may send notifications.** ([#18](https://github.com/diegopetrucci/pi-roam-plugins/pull/18))

- The app is needed because macOS shows the icon of the app that sends a notification. So far that was Script Editor. The plugin makes it at the first desktop notification, on your Mac, with macOS's own tools. Nothing is downloaded.
- If you choose **Allow**, notifications come from Pi. If you don't, or haven't answered yet, they come from Script Editor as before. You can change this in **System Settings → Notifications**.
- If your Mac restarts before you have answered, macOS takes that as a no. To allow notifications from Pi after that, turn on **Pi** in **System Settings → Notifications**.
- A Focus, such as Do Not Disturb, can hold back Pi's notifications until you allow Pi in that Focus.
- To remove the app, remove the plugin, then delete the `notify` folder in Pi's cache folder (`pi-roam paths` says where). "Pi" may stay listed in System Settings.

## Highlights

- **`notify` shows the answer** ([#22](https://github.com/diegopetrucci/pi-roam-plugins/pull/22)): at most 240 characters from the start of the agent's last answer, without its Markdown, instead of "Ready for input". The text has nothing else of the conversation, such as your messages or what the agent's tools gave, unless the answer repeats it.
- **`notify` shows how a session ended** ([#18](https://github.com/diegopetrucci/pi-roam-plugins/pull/18)): a green check or a red mark on macOS, ✅ or ❗ on ntfy, and the desktop's information or error icon on Linux. On Windows there is no icon. The Linux icons haven't been tried on a real desktop.
- **`notify`'s settings** ([#20](https://github.com/diegopetrucci/pi-roam-plugins/pull/20)): on a phone, the **ntfy topic** field now has room for the whole address.
- **A click on a notification on macOS** ([#24](https://github.com/diegopetrucci/pi-roam-plugins/pull/24)) no longer makes macOS show an alert that "Pi.app" was prevented from modifying apps on your Mac. That could happen with v0.3.0 from GitHub. If you then allowed **Pi** under **Privacy & Security → App Management**, you can turn that off again. Leave **Notifications** on.
- **`scheduler`** ([#21](https://github.com/diegopetrucci/pi-roam-plugins/pull/21)): if the computer's clock was set back while a scheduled prompt was being sent, no schedule ran after that until that one was changed or deleted, or Pi restarted. This was rare, and is fixed.
- **`code-reviewer`, `contrarian`, `developer` and `oracle`**: no changes. They have a new version only because the Pi Roam version they are developed against changed.
- **Requires** Pi Roam 1.10.0 or a later 1.x, as before.

## Packages

- `pi-roam-code-reviewer@0.1.2`
- `pi-roam-contrarian@0.1.2`
- `pi-roam-developer@0.1.2`
- `pi-roam-notify@0.2.1`
- `pi-roam-oracle@0.1.2`
- `pi-roam-scheduler@0.1.2`
- `pi-roam-plugins@0.3.1`

## Install

```bash
pi-roam plugin install npm:pi-roam-plugins
```

To install a single plugin, use its own package instead, such as `npm:pi-roam-notify`. Install one or the other: Pi Roam refuses a plugin that two sources provide.

The Mac app [can't install from npm yet](https://github.com/diegopetrucci/pi-roam-plugins/issues/4). Paste `git:github.com/diegopetrucci/pi-roam-plugins@v0.3.1` into **Add plugin** instead. That stays on v0.3.1; without `@v0.3.1` it follows `main`.

New here? Read "Before you update" in the [v0.2.0 notes](https://github.com/diegopetrucci/pi-roam-plugins/releases/tag/v0.2.0) too: it says what the subagents may do without asking you.

<!-- prepare-release:packages [["pi-roam-code-reviewer","0.1.2"],["pi-roam-contrarian","0.1.2"],["pi-roam-developer","0.1.2"],["pi-roam-notify","0.2.1"],["pi-roam-oracle","0.1.2"],["pi-roam-scheduler","0.1.2"],["pi-roam-plugins","0.3.1"]] -->
