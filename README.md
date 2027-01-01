# pi-roam-plugins

A collection of [Pi Roam](https://pi.dev) plugins I made. (Also see: [pi-extensions](https://github.com/diegopetrucci/pi-extensions).)

## Plugins

### Subagents

- [`code-reviewer`](./plugins/code-reviewer): Asks a strong model of another family to review a change against its task.
- [`contrarian`](./plugins/contrarian): Asks a strong model of another family to argue against a plan, a design or a conclusion.
- [`developer`](./plugins/developer): Hands one task to a subagent that implements and checks it.
- [`oracle`](./plugins/oracle): Asks a strong model of another family for a second opinion.

### Automation

- [`notify`](./plugins/notify): Notifies you when an agent finishes, on your computer or your phone.
- [`scheduler`](./plugins/scheduler): Sends a prompt to a session's agent at a set time, on the days you choose.

### Context

- [`context-cap`](./plugins/context-cap): Compacts conversations at about 400,000 tokens on models with a larger context window.
- [`pause-compaction`](./plugins/pause-compaction): Compacts a long conversation when it pauses, shortly before its prompt cache expires. A fork of [pi-compaction](https://github.com/mitsuhiko/pi-compaction) by Armin Ronacher.

### Project knowledge

- [`gnosis`](./plugins/gnosis): Has agents look up and record a project's decisions with [gnosis](https://github.com/skorokithakis/gnosis).

### Writing

- [`quote-reply`](./plugins/quote-reply): Quotes the text you select in an answer in your message.

## Install

Install the full collection:

```bash
pi-roam plugin install npm:pi-roam-plugins
```

You can also paste `npm:pi-roam-plugins` into **Add plugin** on the Plugins page. To install a single plugin, use the command in its README.

**Using the Mac app?** It [can't install from npm yet](https://github.com/diegopetrucci/pi-roam-plugins/issues/4). Paste `git:github.com/diegopetrucci/pi-roam-plugins@release` into **Add plugin** instead. This follows the latest release.

Install a plugin from one source only: either the collection or its own package. Pi Roam refuses a plugin that two sources provide.

A plugin's server code runs on your machine with access to all of your Pi's data, so read it first.

## Development

Each folder in `plugins/` is one plugin and one npm package. To add `plugins/<name>`, start from `node_modules/@earendil-works/pi-roam/examples/hello`, without its `biome.json`. `npm run ci` checks the names, metadata and README entries.

Name the package `pi-roam-<name>` and the plugin (in `plugin.json` and `plugin.ts`) `<name>`. If `npm view pi-roam-<name>` shows the package name is taken, use `@diegopetrucci/pi-roam-<name>` and `diegopetrucci.<name>` instead.

```bash
npm ci --ignore-scripts
npm run format
npm run ci
```

The page tests (`plugins/*/test/*.test.tsx` and `test/*.page.mjs`) run in Chrome or Chromium and fail when they find neither. To use another binary, set `CHROMIUM_BIN` to its path.

The subagent plugins share the code in `shared/subagent`. Edit it there, then run `npm run sync:shared` to copy it into each plugin.

`.gnosis` holds the reasons and decisions that the code can't tell you. Read and add to it with [`gn`](https://github.com/skorokithakis/gnosis#installation), such as `gn search "release OR npm"`. On macOS, `brew install --cask skorokithakis/tap/gnosis` installs it. The checks don't need it.

To try your changes, install the checkout once with `pi-roam plugin install "$PWD"`, then run `pi-roam apply` after each edit.

### Publishing

Packages ship as TypeScript source, with no build step. `pi-roam-plugins` is the collection, and each plugin is also a package of its own.

1. Run `npm run prepare-release -- --input <input.json> --write`. It updates the versions, changelogs and lockfile, and writes the release documents and checklist to `docs/`.
2. Follow `docs/publish-checklist-v<version>.md`. It ends with the `publish.yml` workflow, which publishes through npm OIDC, then commits the collection to the `release` branch.

The workflow can't create a package on npm. For each new package, before running the workflow, publish its first version by hand from a clean checkout of the release tag:

```bash
npm publish --ignore-scripts --access public --workspace <package>
```

Before the first release that the workflow publishes for a package, add the workflow as its trusted publisher. Do it right before that release, since npm drops a trusted publisher that isn't used within about two days:

```bash
npm trust github <package> --file publish.yml --repository diegopetrucci/pi-roam-plugins --environment npm-release --allow-publish
```

For the collection itself, leave out `--workspace <package>`.
