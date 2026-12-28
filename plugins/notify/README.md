# Notify

A Pi Roam plugin that notifies you when an agent finishes and waits for you, on your computer or your phone.

## Install

```bash
pi-roam plugin install npm:pi-roam-notify
```

You can also paste `npm:pi-roam-notify` into **Add plugin** on the Plugins page.

**Using the Mac app?** It [can't install from npm yet](https://github.com/diegopetrucci/pi-roam-plugins/issues/4). Paste `git:github.com/diegopetrucci/pi-roam-plugins` into **Add plugin** instead. This installs the whole collection and follows `main`, so you may get changes before they are released.

## Use

Desktop notifications are on once the plugin is installed. To change how you are notified, open **Notifications** in Global's things:

- **Desktop notification**: on the computer Pi runs on.
- **Sound**: on the same computer. Off at first.
- **ntfy topic**: for your phone. Install the [ntfy](https://ntfy.sh) app, subscribe to a topic with a name nobody can guess, and enter its full address, such as `https://ntfy.sh/my-secret-topic`. Your own ntfy server works too.

**Send a test** sends one through everything that is on and shows what went wrong.

## Good to know

- You are notified when a session's agent finishes or fails, once its subagents are done too. You aren't when you stop it.
- A notification shows the session's name and "Ready for input", or why it failed. A session can be named after the start of your first message, so that may show too. Nothing else of the conversation does.
- It covers every session in your Pi, also private ones and those of other people, and also the session you are looking at.
- Anyone who knows an ntfy topic can read it, and on ntfy.sh the session names pass through that server. Topics that need a login aren't supported.
- Only Admins of Global see and change these settings. Agents can't.
- A finished session has a green check, a failed one a red mark. On Linux they have your desktop's information and error icons, on ntfy ✅ and ❗. On Windows they have no picture.
- On Linux, notifications need `notify-send`, and sounds `canberra-gtk-play` or `paplay`.

### On macOS

- Notifications come from **Pi**, a small app the plugin makes on your Mac with macOS's own tools, as macOS shows the icon of the app that sends them. Nothing is downloaded. The app is in the `notify` folder of Pi's cache folder (`pi-roam paths` says where).
- The first notification makes macOS ask whether Pi may send notifications: choose **Allow**. A small process waits for your answer, also when Pi stops: macOS takes it as a no when that process ends, as in a restart.
- Without your permission, notifications come from **Script Editor**, with its icon, if you allow those. Turn on **Pi** or **Script Editor** in **System Settings → Notifications**.
- Those from Pi: a session's new one replaces its last, and a click brings the Pi Roam app forward, if you have it. It can't open the session.
- To remove the app, remove the plugin, then delete that `notify` folder.

Adapted from my pi extension [`notify`](https://github.com/diegopetrucci/pi-extensions/tree/main/extensions/notify). Its terminal notifications and bell are left out, as Pi Roam doesn't run in a terminal.
