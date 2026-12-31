# Publish checklist — v0.5.0

## Status and scope

**Published on 2026-12-31.** Both packages are verified on npm, and the `release` branch has the release; see "Publication record" below. Diego approved it. Public title: **Quote part of an answer**.

2 packages:

- `pi-roam-quote-reply` 0.1.0: a new plugin ([#32](https://github.com/diegopetrucci/pi-roam-plugins/pull/32)), and its first version on npm.
- `pi-roam-plugins` 0.5.0: the collection, which contains it.

The other six plugins are the same as on npm, so `prepare-release` leaves them out.

`publish.yml` can't create a package on npm, so Diego published `pi-roam-quote-reply` by hand from the tag. The workflow then skipped it and published `pi-roam-plugins`, whose trusted publisher v0.4.0 used.

## Target package versions

- [x] `pi-roam-quote-reply@0.1.0`
- [x] `pi-roam-plugins@0.5.0`

## Validation evidence

- [x] `prepare-release --write` selected 2 packages, with v0.4.0 as the previous release. A dry run after it reports changelog action `keep` for both.
- [x] Changelog placeholders replaced in both CHANGELOG.md files.
- [x] `npm run ci` passed: 315 tests, 0 failed.
- [x] Contributor audit of `v0.4.0..HEAD` passed on the release branch (no external contributors).
- [x] The command for the first publish, with `--dry-run`, in a fresh clone of a local `v0.5.0` tag without `npm ci`: 14 files, version 0.1.0, public access.
- [x] `publish-release.mjs` against a local `v0.5.0` tag, with npm's answers about `pi-roam-quote-reply`, the GitHub release and `npm publish` simulated:
  - published by hand from the tag: it is skipped and `pi-roam-plugins` is published. The script compares contents only, and asks for neither provenance nor a trusted publisher;
  - not on npm: it is planned as `publish`. If npm then refuses it, the run stops before the collection;
  - on npm with other contents, or while `latest` is still `0.0.0-stage`: the script refuses before publishing anything.
- [x] `npm pack` of the collection contains `plugins/quote-reply` (14 files), whatever happens to the plugin's own package.
- [x] Update from v0.4.0 in a throwaway Pi on Pi Roam 1.12.0, with a scripted model and the desktop channel off. The Pi followed `@release` of a local copy of that branch. The commands of `publish.yml`'s last job, run by hand, added this release to it as one commit. All seven plugins loaded at the expected versions, and the notification settings were kept. In headless Chrome, **Reply** quoted a passage, and the model received the quote and the reply.
- [x] [#32](https://github.com/diegopetrucci/pi-roam-plugins/pull/32): on Diego's iPhone, in Safari: a passage, a list as a chip, and moving a handle later. A later commit changed where the button is for code blocks and tables.
- [x] GitHub CI passed on the release PR.

Not tried: code blocks and tables on a phone, the Mac app itself, Android, and Pi Roam 1.10.0.

Observed 2026-12-31 on Node 26.15.1.

## Before the workflow

- [x] The date of the new changelog entries, 2026-12-31, is the day of the release. If not, change it in both changelogs before merging
- [x] Diego: approve merging the release PR once its checks pass, the tag, the GitHub release and the dispatch of `publish.yml`
- [x] the prep PR's merge commit on `main` is tagged, and the GitHub release has the whole of `docs/github-release-v0.5.0.md` as its text
- [x] Diego: publish the new package from a clean checkout of the tag. `npm login` is only needed if `npm whoami` fails:

  ```bash
  git clone --depth 1 --branch v0.5.0 https://github.com/diegopetrucci/pi-roam-plugins.git ~/pi-roam-plugins-v0.5.0
  cd ~/pi-roam-plugins-v0.5.0
  npm whoami || npm login
  npm publish --ignore-scripts --access public --workspace pi-roam-quote-reply --dry-run
  npm publish --ignore-scripts --access public --workspace pi-roam-quote-reply
  npm view pi-roam-quote-reply version
  ```

- [x] `npm view` shows `0.1.0`. For some minutes it may show an error 404 or `0.0.0-stage`
- [x] run `scripts/publish-release.mjs v0.5.0 --dry-run`: it skips `pi-roam-quote-reply` and publishes `pi-roam-plugins`. Don't dispatch the workflow before it does. Run it from a full clone: the shallow one above has neither `origin/main` nor `v0.4.0`
- [x] add no trusted publisher for `pi-roam-quote-reply` yet. npm drops one that isn't used within about two days, and this workflow run skips the package, so it wouldn't use it. Add it right before the plugin's next release
- [x] after the prep PR, merge nothing into `main` until the workflow has finished

## Agent-safe follow-up actions

- [x] run `npm run release:contributors -- --from v0.4.0 --to HEAD "docs/github-release-v0.5.0.md"` and fix any missing credits before committing and tagging
- [x] obtain explicit user approval before any commit-creating command, then commit release prep changes outside this tool
- [x] tag the release outside this tool
- [x] push the branch and tag outside this tool
- [x] after tagging, re-run `npm run release:contributors -- --from v0.4.0 --to v0.5.0 "docs/github-release-v0.5.0.md"` as final verification before dispatching publish.yml
- [x] create the GitHub release outside this tool

## Authorized trusted OIDC release actions

- [x] with an explicit user release request, run `scripts/publish-release.mjs v0.5.0 --dry-run` and review the exact tag, body, package, and tarball evidence
- [x] dispatch the trusted `publish.yml` workflow only when the authenticated GitHub identity is permitted, from verified `main`, with the exact release tag in both `release_tag` and `confirmation` fields
- [x] inspect the verified package plan and confirm the audited contributor evidence and exact public-body/package evidence before approval
- [x] approve the protected `npm-release` environment deployment only with an eligible authenticated GitHub identity; required reviewers and the `main` deployment-branch restriction remain enforced and must never be bypassed or disabled; because the repository has a single maintainer, `npm-release` has `prevent_self_review` off, so record which identity dispatched and which approved, and note any self-approval explicitly in the release checklist. An agent dispatched the run with `diegopetrucci`'s GitHub login, and `diegopetrucci` approved it, so this counts as a self-approval
- [x] if GitHub rejects the identity's dispatch or approval, escalate to an eligible human; never bypass or disable protection (not needed)
- [x] apart from the first version of `pi-roam-quote-reply`, let the workflow publish through npm OIDC only; never run local `npm publish` or use legacy npm token/OTP credentials
- [x] after verified workflow publication success, wait five minutes before post-publish registry/package-page or npm-install verification

## After publishing

- [x] `release` has exactly one new commit, "v0.5.0, from `<commit>`", with the commit of the tag
- [x] a clean `npm install --ignore-scripts pi-roam-plugins@0.5.0` contains the seven plugins. `pi-roam-plugins` has provenance; `pi-roam-quote-reply` has none, as expected for a first version published by hand
- [x] Diego's Pi, which follows `@release`, offers the update on its Plugins page
- [x] propose a row for `quote-reply` in the community directory

## Publication record

- **Preparation and tag:** prep PR [#34](https://github.com/diegopetrucci/pi-roam-plugins/pull/34) merged as `aaa15ea`, with a tree identical to the PR head. CI and CodeQL passed on the merge commit. Annotated tag `v0.5.0` points to it.
- **GitHub release:** [v0.5.0](https://github.com/diegopetrucci/pi-roam-plugins/releases/tag/v0.5.0), published 2026-12-31T18:50:58Z from `docs/github-release-v0.5.0.md`.
- **By hand:** Diego published `pi-roam-quote-reply@0.1.0` from a clone of the tag. npm showed `0.0.0-stage` from 19:41 UTC and 0.1.0 from 19:44 UTC. Its shasum, `6d6f2cdece202c84c109b371602600e79a1451cc`, is that of the package built from the tag. It has no provenance and no trusted publisher yet: add the trusted publisher right before the plugin's next release.
- **Before the approval:** the contributor audit of `v0.4.0..v0.5.0` passed. A local dry run and the workflow's own plan, read in the log of its verify job, both skipped `pi-roam-quote-reply` and published `pi-roam-plugins`.
- **Run [53027651267](https://github.com/diegopetrucci/pi-roam-plugins/actions/runs/53027651267)** (from `aaa15ea`, first attempt): dispatched at 19:45 UTC. The publish job ran from 19:46 to 19:48 UTC. `main` stayed at `aaa15ea` until it had finished.
- **Verification** (after five minutes): `latest` is the target version for both, and a new dry run reports 2 `skip`. `pi-roam-plugins` has provenance that names this repository, `publish.yml`, commit `aaa15ea` and this run. A clean `npm install --ignore-scripts pi-roam-plugins@0.5.0` contains the seven plugins, and `npm audit signatures` passes on it. Its `quote-reply` has the same files as `pi-roam-quote-reply@0.1.0`.
- **The `release` branch:** one new commit, `dcca245`, "v0.5.0, from aaa15ea…", by `github-actions[bot]`, on top of v0.4.0's `461ba47`. Its files are the same as in the npm package, apart from `package.json`, which leaves out `devDependencies`, `scripts` and `files`.
- **In a Pi:** Diego's own Pi, which follows `@release`, offers the update from `461ba47` to `dcca245`. It wasn't installed yet when this was written.

<!-- prepare-release:packages [["pi-roam-quote-reply","0.1.0"],["pi-roam-plugins","0.5.0"]] -->
