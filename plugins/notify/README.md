# Notify

A Pi Roam plugin that notifies you when an agent finishes and waits for you, on your computer or your phone.

![A notification on a Mac, with Pi's icon and a green check: the session's name, “Water the garden”, and below it the start of the agent's answer.](https://raw.githubusercontent.com/diegopetrucci/pi-roam-plugins/main/docs/images/notify-notification.png)

![The Notifications settings: switches for the desktop notification, the sound and showing the answer, a field for an ntfy topic, and a button that sends a test.](https://raw.githubusercontent.com/diegopetrucci/pi-roam-plugins/main/docs/images/notify-settings.png)

## Install

```bash
pi-roam plugin install npm:pi-roam-notify
```

You can also paste `npm:pi-roam-notify` into **Add plugin** on the Plugins page.

**Using the Mac app?** It [can't install from npm yet](https://github.com/diegopetrucci/pi-roam-plugins/issues/4). Paste `git:github.com/diegopetrucci/pi-roam-plugins@release` into **Add plugin** instead. This installs the whole collection and follows its latest release.

## Use

Desktop notifications are on once the plugin is installed. To change how you are notified, open **Notifications** in Global's things:

- **Desktop notification**: on the computer Pi runs on.
- **Sound**: on the same computer. Off at first.
- **ntfy topic**: for your phone. Install the [ntfy](https://ntfy.sh) app, subscribe to a topic with a name nobody can guess, and enter its full address, such as `https://ntfy.sh/my-secret-topic`. Your own ntfy server works too.

**Send a test** sends one through everything that is on and shows what went wrong.

### What a notification says

- The title is the session's name, which can be the start of your first message.
- The text is the start of the agent's last answer, at most 240 characters, without its Markdown. Code blocks are left out, unless there is nothing else.
- When there is no answer, it says "Ready for input". When the agent failed, it says why.
- The text has nothing else of the conversation, such as your messages, the agent's thinking, what its tools gave or its subagents' answers, unless the answer repeats it.
- A Private session never shows its answer, not even an owner's: it says "Ready for input". The same goes for a session in a Private workspace. Pi Roam makes a session Private by itself when you give its agent a role outside the session.
- It also says "Ready for input" when the answer can't be read within a few seconds, or when the session is at work again by then.

### Where that text goes

- **Desktop notification**: to the system's notifications on the computer Pi runs on. They may show on its lock screen.
- **ntfy topic**: to the topic's server, such as ntfy.sh, and through it to your phone. The server and anyone who knows the topic's name can read it. If your Pi has a public address, the link to the session goes there too, with your Pi's host name in it.

To keep answers out of both, turn off **Show the answer** in **Notifications**. The session's name and the link are still sent.

**Show the answer** is on unless you turn it off, also after an update from 0.1.1 or older, which sent no answers. So if you had an ntfy topic set, the start of each answer now goes to its server too.

### Opening the session

- **On your phone**, a tap opens the session in the browser, if your Pi has a **Public address** (in Global's things) or remote access through Radius. Your phone must be able to reach that address, and you still need to be signed in to Pi there: the link signs nobody in. Without such an address, a tap opens the ntfy app.
- **On a Mac**, a click brings the Pi Roam app forward and opens the session in the window you are using. No other window opens, and Back returns to where you were. A message you haven't sent to an agent stays as a draft. This happens when the window shows Home or a conversation, with no other view open beside it. Any other page stays, so that nothing you typed is lost: a notice there offers to open the session. This is for the Pi's owner, in the Pi Roam app on the computer Pi runs on, and only for notifications from [**Pi**](#on-macos).
- With several Pi Roam windows open, the one with the focus goes to the session. If none that shows this Pi has it within a second, one of those you can see goes there instead, and it may stay behind another window.
- After an update of this plugin, a click on a notification from before it may do nothing.
- If the session is archived or deleted, a click only brings the app forward. It does the same when no window you can see shows that Pi.

### Groups

- **On a Mac**, Notification Center groups notifications by session, and keeps about five of each session's newest. After several in quick succession there may be a few more, until the next one arrives. This needs **Notification grouping** at **Automatic**, for **Pi** in **System Settings → Notifications**: **By Application** puts all of them in one group.
- **On an iPhone**, all of a topic's notifications are one group. The ntfy app decides that.

## Good to know

- You are notified when a session's agent finishes or fails, once its subagents are done too. You aren't when you stop it.
- It covers every session in your Pi, also Private ones and those of other people, and also the session you are looking at.
- ntfy topics that need a login aren't supported.
- Only Admins of Global see and change these settings. Agents can't.
- A finished session has a green check, a failed one a red mark. On Linux they have your desktop's information and error icons, on ntfy ✅ and ❗. On Windows they have no picture.
- On Linux, notifications need `notify-send`, and sounds `canberra-gtk-play` or `paplay`.

### On macOS

- Notifications come from **Pi**, a small app the plugin makes on your Mac with macOS's own tools, as macOS shows the icon of the app that sends them. Nothing is downloaded. The app is in the `notify` folder of Pi's cache folder (`pi-roam paths` says where).
- The first notification makes macOS ask whether Pi may send notifications: choose **Allow**. A small process waits for your answer, also when Pi stops: macOS takes it as a no when that process ends, as in a restart.
- Without your permission, notifications come from **Script Editor**, with its icon, if you allow those. Turn on **Pi** or **Script Editor** in **System Settings → Notifications**.
- A Focus, such as Do Not Disturb, can hold back Pi's notifications until you allow Pi in that Focus.
- To remove the app, remove the plugin, then delete that `notify` folder.

Adapted from my pi extension [`notify`](https://github.com/diegopetrucci/pi-extensions/tree/main/extensions/notify). Its terminal notifications and bell are left out, as Pi Roam doesn't run in a terminal.
