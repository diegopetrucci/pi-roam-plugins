# Publish checklist — v0.6.0

## Status and scope

**Published on 2027-01-01.** All 9 packages are verified on npm, and the `release` branch has the release; see "Publication record" below. Diego approved it. Public title: **A cap for very long conversations**.

9 packages:

- `pi-roam-context-cap` 0.1.0: a new plugin ([#42](https://github.com/diegopetrucci/pi-roam-plugins/pull/42)), and its first version on npm.
- `pi-roam-scheduler` 0.1.4 and `pi-roam-notify` 0.3.1: a readable date in scheduled prompts, and room for the ntfy address ([#41](https://github.com/diegopetrucci/pi-roam-plugins/pull/41)).
- `pi-roam-code-reviewer`, `-contrarian`, `-developer`, `-oracle` 0.1.4 and `pi-roam-quote-reply` 0.1.1: a picture in the README ([#37](https://github.com/diegopetrucci/pi-roam-plugins/pull/37), [#40](https://github.com/diegopetrucci/pi-roam-plugins/pull/40)), which is part of the npm package.
- `pi-roam-plugins` 0.6.0: the collection.

`publish.yml` can't create a package on npm, so Diego published `pi-roam-context-cap` by hand from the tag, and the workflow skipped it. The workflow published the other 8. `pi-roam-quote-reply`'s first version was published by hand, so Diego added its trusted publisher before the workflow ran.

## Target package versions

- [x] `pi-roam-code-reviewer@0.1.4`
- [x] `pi-roam-context-cap@0.1.0`
- [x] `pi-roam-contrarian@0.1.4`
- [x] `pi-roam-developer@0.1.4`
- [x] `pi-roam-notify@0.3.1`
- [x] `pi-roam-oracle@0.1.4`
- [x] `pi-roam-quote-reply@0.1.1`
- [x] `pi-roam-scheduler@0.1.4`
- [x] `pi-roam-plugins@0.6.0`

## Validation evidence

- [x] `prepare-release --write` selected 9 packages, with v0.5.0 as the previous release. A dry run after it reports changelog action `keep` for all 9.
- [x] Changelog placeholders replaced in all 9 CHANGELOG.md files.
- [x] `npm run ci` passed: 330 tests, 0 failed.
- [x] Contributor audit of `v0.5.0..HEAD` passed on the release branch (no external contributors).
- [x] Update from v0.5.0 in a throwaway Pi on Pi Roam 1.12.0, with a scripted model and the desktop channel off. The Pi followed `@release` of a local copy of that branch. All eight plugins loaded at the expected versions, and the notification settings were kept. In headless Chrome, **Reply** quoted a passage.
- [x] In that Pi, a conversation from before the update, on a scripted model with a window of 1,000,000 tokens that reported 450,000 used, was compacted once, before its next answer, and not again after that.
- [x] GitHub CI passed on the release PR.

Not tried: `context-cap` with a real model, and the update on Pi Roam 1.10.0 and 1.11.0. The server tests of `context-cap` passed on both in #42.

Observed 2027-01-01 on Node 26.15.1.

## Before the workflow

- [x] the prep PR's merge commit on `main` is tagged, and the GitHub release has the whole of `docs/github-release-v0.6.0.md` as its text
- [x] Diego: publish the new package from a clean clone of the tag. `npm login` is only needed if `npm whoami` fails:

  ```bash
  git clone --depth 1 --branch v0.6.0 https://github.com/diegopetrucci/pi-roam-plugins.git ~/roam-v0.6.0
  cd ~/roam-v0.6.0
  npm whoami || npm login
  npm publish --ignore-scripts --access public --workspace pi-roam-context-cap --dry-run
  npm publish --ignore-scripts --access public --workspace pi-roam-context-cap
  npm view pi-roam-context-cap version
  ```

- [x] `npm view` shows `0.1.0`. For some minutes it may show an error 404 or `0.0.0-stage`
- [x] Diego: right before the workflow, add it as the trusted publisher of `pi-roam-quote-reply`:

  ```bash
  npm trust github pi-roam-quote-reply --file publish.yml --repository diegopetrucci/pi-roam-plugins --environment npm-release --allow-publish
  ```

- [x] run `scripts/publish-release.mjs v0.6.0 --dry-run` from a full clone: it skips `pi-roam-context-cap` and publishes the other 8. Don't dispatch the workflow before it does
- [x] add no trusted publisher for `pi-roam-context-cap` yet. npm drops one that isn't used within about two days, and this run skips the package. Add it right before the plugin's next release
- [x] after the prep PR, merge nothing into `main` until the workflow has finished

## Agent-safe follow-up actions

- [x] run `npm run release:contributors -- --from v0.5.0 --to HEAD "docs/github-release-v0.6.0.md"` and fix any missing credits before committing and tagging
- [x] obtain explicit user approval before any commit-creating command, then commit release prep changes outside this tool
- [x] tag the release outside this tool
- [x] push the branch and tag outside this tool
- [x] after tagging, re-run `npm run release:contributors -- --from v0.5.0 --to v0.6.0 "docs/github-release-v0.6.0.md"` as final verification before dispatching publish.yml
- [x] create the GitHub release outside this tool

## Authorized trusted OIDC release actions

- [x] with an explicit user release request, run `scripts/publish-release.mjs v0.6.0 --dry-run` and review the exact tag, body, package, and tarball evidence
- [x] dispatch the trusted `publish.yml` workflow only when the authenticated GitHub identity is permitted, from verified `main`, with the exact release tag in both `release_tag` and `confirmation` fields
- [x] inspect the verified package plan and confirm the audited contributor evidence and exact public-body/package evidence before approval
- [x] approve the protected `npm-release` environment deployment only with an eligible authenticated GitHub identity; required reviewers and the `main` deployment-branch restriction remain enforced and must never be bypassed or disabled; because the repository has a single maintainer, `npm-release` has `prevent_self_review` off, so record which identity dispatched and which approved, and note any self-approval explicitly in the release checklist. An agent dispatched the run with `diegopetrucci`'s GitHub login, and `diegopetrucci` approved it, so this counts as a self-approval
- [x] if GitHub rejects the identity's dispatch or approval, escalate to an eligible human; never bypass or disable protection (not needed)
- [x] apart from the first version of `pi-roam-context-cap`, let the workflow publish through npm OIDC only; never run local `npm publish` or use legacy npm token/OTP credentials
- [x] after verified workflow publication success, wait five minutes before post-publish registry/package-page or npm-install verification

## After publishing

- [x] `release` has exactly one new commit, "v0.6.0, from `<commit>`", with the commit of the tag
- [x] a clean `npm install --ignore-scripts pi-roam-plugins@0.6.0` contains the eight plugins. All packages but `pi-roam-context-cap` have provenance
- [x] Diego's Pi, which follows `@release`, offers the update on its Plugins page
- [x] propose a row for `context-cap` in the community directory

## Publication record

- **Preparation and tag:** prep PR [#43](https://github.com/diegopetrucci/pi-roam-plugins/pull/43) merged as `29cb699`, with a tree identical to the PR head. CI and CodeQL passed on the merge commit. Annotated tag `v0.6.0` points to it.
- **GitHub release:** [v0.6.0](https://github.com/diegopetrucci/pi-roam-plugins/releases/tag/v0.6.0), published 2027-01-01T07:54:51Z from `docs/github-release-v0.6.0.md`.
- **By hand:** Diego published `pi-roam-context-cap@0.1.0` from a clone of the tag. npm showed `0.0.0-stage` from 08:03 UTC and 0.1.0 from 08:04 UTC. Its shasum, `24f6c021fa2c5196b40c94601b6a557c70a47081`, is that of the package built from the tag. It has no provenance and no trusted publisher yet: add the trusted publisher right before the plugin's next release.
- **Trusted publisher:** Diego added the one of `pi-roam-quote-reply` just before the run, which used it.
- **Before the approval:** the contributor audit of `v0.5.0..v0.6.0` passed. A local dry run and the workflow's own plan, read in the log of its verify job, both skipped `pi-roam-context-cap` and published the other 8.
- **Run [53110759843](https://github.com/diegopetrucci/pi-roam-plugins/actions/runs/53110759843)** (from `29cb699`, first attempt): dispatched at 08:05 UTC. The publish job ran from 08:16 to 08:34 UTC and published all 8. `main` stayed at `29cb699` until it had finished.
- **Verification** (after five minutes): `latest` is the target version for all 9, and a new dry run reports 9 `skip`. The 8 from the workflow have provenance that names `publish.yml`, commit `29cb699` and this run. A clean `npm install --ignore-scripts pi-roam-plugins@0.6.0` contains the eight plugins, and `npm audit signatures` passes on it. Its `context-cap` has the same files as `pi-roam-context-cap@0.1.0`.
- **The `release` branch:** one new commit, `3e734af`, "v0.6.0, from 29cb699…", by `github-actions[bot]`, on top of v0.5.0's `dcca245`. Its files are the same as in the npm package, apart from `package.json`, which leaves out `devDependencies`, `scripts` and `files`.
- **In a Pi:** Diego's own Pi, which follows `@release`, offered the update from `dcca245` to `3e734af`.

<!-- prepare-release:packages [["pi-roam-code-reviewer","0.1.4"],["pi-roam-context-cap","0.1.0"],["pi-roam-contrarian","0.1.4"],["pi-roam-developer","0.1.4"],["pi-roam-notify","0.3.1"],["pi-roam-oracle","0.1.4"],["pi-roam-quote-reply","0.1.1"],["pi-roam-scheduler","0.1.4"],["pi-roam-plugins","0.6.0"]] -->
