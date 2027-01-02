# Changelog

Notable user-facing changes to this package are listed here, newest first.

## [0.3.2] - 2027-01-02

- Fixed: a pipe escaped in a table cell (`\|`) no longer splits the cell in a notification's text.
- Fixed: a notification's text is cleaner around linked images, links with unusual addresses, code after underlined headings, and bold or struck text with HTML in it.

## [0.3.1] - 2027-01-01

- The ntfy topic's address has a line of its own on computers too, so that it can be read in full.
- The README now shows pictures of a notification and of the settings.

## [0.3.0] - 2026-12-31

- **A click on a notification opens its session.** On a Mac it opens in the Pi Roam app. On your phone, a tap on an ntfy notification opens it in the browser, if your Pi has a public address or remote access through Radius.
- **If you use ntfy and your Pi has such an address, each notification now carries a link to the session, with your Pi's host name in it.** The topic's server, such as ntfy.sh, and anyone who knows the topic can see it. Opening the link still needs signing in.
- On a Mac, a page moves to the session by itself only from Home or a conversation with nothing else open beside it. Any other page stays, and a notice there offers to open the session.
- On a Mac, Notification Center groups notifications by session and keeps about five of each session's newest, instead of only the last one. On an iPhone, the ntfy app still puts all of a topic's notifications in one group.
- After this update, a click on a notification from before it may do nothing on a Mac.
- Fixed: a link that goes over several lines, or whose address has several brackets, now shows its text only in a notification. Its address could show before.
- Fixed: indented code is now left out of a notification, like other code blocks.
- README: the Mac app now installs from the `release` branch, which follows the latest release.

## [0.2.1] - 2026-12-29

- Fixed: on macOS, a click on a notification could make macOS show an alert that "Pi.app" was prevented from modifying apps on your Mac. If you then allowed **Pi** under **Privacy & Security → App Management**, you can turn that off again. Leave **Notifications** on.
- 0.2.0 was never published to npm. Coming from 0.1.1, read its changes below too: notifications now show the start of the agent's answer, also through ntfy.

## [0.2.0] - 2026-12-29

- **Notifications now show the start of the agent's last answer, for everyone**, instead of "Ready for input". This is on after the update, also if you already use an ntfy topic: the start of each answer then goes through the topic's server, such as ntfy.sh, and the server and anyone who knows the topic can read it. To stop this, turn off **Show the answer** in **Notifications**, in Global's things.
- A Private session, or one in a Private workspace, never shows its answer: it still says "Ready for input".
- **On macOS, the plugin now makes a small app called Pi on your Mac**, so that notifications have Pi's icon. macOS asks once whether "Pi" may send notifications. Unless you allow it, they come from Script Editor, as before. To remove the app, remove the plugin and delete the `notify` folder in Pi's cache folder.
- You can tell how a session ended: a green check or a red mark on macOS, ✅ or ❗ on ntfy, and the desktop's information or error icon on Linux.
- On macOS, a session's new notification from Pi replaces its last one.
- Fixed: on a phone, the **ntfy topic** field was too narrow to read the address.

## [0.1.1] - 2026-12-28

- No changes to the plugin. This version is published by the release workflow, so npm shows its provenance: which commit it was built from.

## [0.1.0] - 2026-12-28

- First release. You get a notification when a session's agent finishes or fails: on the computer Pi runs on, or on your phone through [ntfy](https://ntfy.sh).
- Desktop notifications are on once it is installed. A sound and an ntfy topic can be added in **Notifications**, in Global's things.
- It covers every session in your Pi, also private ones and other people's. It shows the session's name, which can be the start of your first message, and why it failed.
