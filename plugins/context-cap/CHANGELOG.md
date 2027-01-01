# Changelog

Notable user-facing changes to this package are listed here, newest first.

## [0.1.0] - 2027-01-01

- First release. On models with a larger context window, Pi compacts a conversation at about 400,000 tokens instead of near the end of the window. This is on after the install, for every session and its subagents, also those you already have.
- A conversation that is longer now is compacted once, before its next answer. A compaction can't be undone. The original messages stay in the session, and its agent can still search them.
- Change the limit or turn it off in **Settings → Things → Context cap**. A workspace or session can have a limit of its own.
