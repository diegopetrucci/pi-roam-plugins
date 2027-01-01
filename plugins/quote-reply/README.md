# Quote reply

A Pi Roam plugin that quotes the text you select in an answer in your message.

![On the left, a sentence is selected in an answer, with the Reply button above it. On the right, the same sentence is quoted in the message, with a reply written below it.](https://raw.githubusercontent.com/diegopetrucci/pi-roam-plugins/main/docs/images/quote-reply.png)

## Install

```bash
pi-roam plugin install npm:pi-roam-quote-reply
```

You can also paste `npm:pi-roam-quote-reply` into **Add plugin** on the Plugins page.

**Using the Mac app?** It [can't install from npm yet](https://github.com/diegopetrucci/pi-roam-plugins/issues/4). Paste `git:github.com/diegopetrucci/pi-roam-plugins@release` into **Add plugin** instead. This installs the whole collection and follows its latest release.

## Use

Select text in an answer and press **Reply**. The text goes to the end of your message as a quote, and you write your reply below it. Nothing is sent until you send it. You can quote several passages in one message, each with its own reply.

The quote looks like the one Pi Roam's own **Quote** button makes: a short passage is text, which you can edit, and a longer one is a chip, which you remove with Backspace. The agent gets both as Markdown quotes, with their lists, tables, code blocks and formulas.

## Good to know

- The text must be in one answer, or in one message from another agent. **Reply** doesn't show for people's messages, for tool output, for a selection across several messages, or in a session you can only read.
- On a phone, **Reply** shows in the lower corner, just above the message box, away from the system's own menu.
- To quote a whole answer, use Pi Roam's **Quote** button below it. It is also the way to quote with the keyboard alone: **Reply** has no shortcut.
- A code block loses its language, and part of a table is quoted as whole rows below the table's header.
- Pi Roam has no official way to tell which answer a selection is in, so the plugin looks for two internal marks on the page (`data-attach-drop` and `data-transcript-markdown`). If a later version of Pi Roam changes them, **Reply** no longer shows until the plugin is updated. Nothing else is affected.

## Similar plugins

Others have made this too, among them [sotte/pi-roam-quote-selection](https://github.com/sotte/pi-roam-quote-selection) and [geronimi73/pi-roam-quote-selection](https://github.com/geronimi73/pi-roam-quote-selection). To write comments on several passages and send them together, see [pi-roam-annotations](https://github.com/rolandkakonyi/pi-roam-annotations).
