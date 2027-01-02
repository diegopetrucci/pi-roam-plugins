# Changelog

Notable user-facing changes to this package are listed here, newest first.

## [0.1.0] - 2027-01-02

- First release. When a conversation of 200,000 tokens or more pauses, its older part is summarized shortly before Claude's prompt cache expires, so that going on later costs less. **This is on after the install, for every session, project thread and other subagent, also those you already have.**
- **A compaction can't be undone.** The original messages stay in the conversation, and its agent can search them. What you wrote is copied into the summary word for word, up to the newest 60,000 characters.
- Change the size or turn it off in **Settings → Things → Pause compaction**, which also shows what it saved.
- It works with Claude from Anthropic and through GitHub Copilot. With other models it does nothing.
- A fork of [pi-compaction](https://github.com/mitsuhiko/pi-compaction) by Armin Ronacher.
