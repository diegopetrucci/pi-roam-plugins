# Publish checklist — v0.6.0

## Status and scope

**Prepared, not published.** On 2027-01-01 Diego approved merging the release PR, the tag, the GitHub release and the dispatch of `publish.yml`. Public title: **A cap for very long conversations**.

9 packages:

- `pi-roam-context-cap` 0.1.0: a new plugin ([#42](https://github.com/diegopetrucci/pi-roam-plugins/pull/42)), and its first version on npm.
- `pi-roam-scheduler` 0.1.4 and `pi-roam-notify` 0.3.1: a readable date in scheduled prompts, and room for the ntfy address ([#41](https://github.com/diegopetrucci/pi-roam-plugins/pull/41)).
- `pi-roam-code-reviewer`, `-contrarian`, `-developer`, `-oracle` 0.1.4 and `pi-roam-quote-reply` 0.1.1: a picture in the README ([#37](https://github.com/diegopetrucci/pi-roam-plugins/pull/37), [#40](https://github.com/diegopetrucci/pi-roam-plugins/pull/40)), which is part of the npm package.
- `pi-roam-plugins` 0.6.0: the collection.

`publish.yml` can't create a package on npm, so Diego publishes `pi-roam-context-cap` by hand from the tag, and the workflow skips it. The workflow publishes the other 8. `pi-roam-quote-reply`'s first version was published by hand, so it needs a trusted publisher before the workflow runs.

## Target package versions

- [ ] `pi-roam-code-reviewer@0.1.4`
- [ ] `pi-roam-context-cap@0.1.0`
- [ ] `pi-roam-contrarian@0.1.4`
- [ ] `pi-roam-developer@0.1.4`
- [ ] `pi-roam-notify@0.3.1`
- [ ] `pi-roam-oracle@0.1.4`
- [ ] `pi-roam-quote-reply@0.1.1`
- [ ] `pi-roam-scheduler@0.1.4`
- [ ] `pi-roam-plugins@0.6.0`

## Validation evidence

- [x] `prepare-release --write` selected 9 packages, with v0.5.0 as the previous release. A dry run after it reports changelog action `keep` for all 9.
- [x] Changelog placeholders replaced in all 9 CHANGELOG.md files.
- [x] `npm run ci` passed: 330 tests, 0 failed.
- [x] Contributor audit of `v0.5.0..HEAD` passed on the release branch (no external contributors).
- [x] Update from v0.5.0 in a throwaway Pi on Pi Roam 1.12.0, with a scripted model and the desktop channel off. The Pi followed `@release` of a local copy of that branch. All eight plugins loaded at the expected versions, and the notification settings were kept. In headless Chrome, **Reply** quoted a passage.
- [x] In that Pi, a conversation from before the update, on a scripted model with a window of 1,000,000 tokens that reported 450,000 used, was compacted once, before its next answer, and not again after that.
- [ ] GitHub CI passed on the release PR.

Not tried: `context-cap` with a real model, and the update on Pi Roam 1.10.0 and 1.11.0. The server tests of `context-cap` passed on both in #42.

Observed 2027-01-01 on Node 26.15.1.

## Before the workflow

- [ ] the prep PR's merge commit on `main` is tagged, and the GitHub release has the whole of `docs/github-release-v0.6.0.md` as its text
- [ ] Diego: publish the new package from a clean clone of the tag. `npm login` is only needed if `npm whoami` fails:

  ```bash
  git clone --depth 1 --branch v0.6.0 https://github.com/diegopetrucci/pi-roam-plugins.git ~/roam-v0.6.0
  cd ~/roam-v0.6.0
  npm whoami || npm login
  npm publish --ignore-scripts --access public --workspace pi-roam-context-cap --dry-run
  npm publish --ignore-scripts --access public --workspace pi-roam-context-cap
  npm view pi-roam-context-cap version
  ```

- [ ] `npm view` shows `0.1.0`. For some minutes it may show an error 404 or `0.0.0-stage`
- [ ] Diego: right before the workflow, add it as the trusted publisher of `pi-roam-quote-reply`:

  ```bash
  npm trust github pi-roam-quote-reply --file publish.yml --repository diegopetrucci/pi-roam-plugins --environment npm-release --allow-publish
  ```

- [ ] run `scripts/publish-release.mjs v0.6.0 --dry-run` from a full clone: it skips `pi-roam-context-cap` and publishes the other 8. Don't dispatch the workflow before it does
- [ ] add no trusted publisher for `pi-roam-context-cap` yet. npm drops one that isn't used within about two days, and this run skips the package. Add it right before the plugin's next release
- [ ] after the prep PR, merge nothing into `main` until the workflow has finished

## Agent-safe follow-up actions

- [x] run `npm run release:contributors -- --from v0.5.0 --to HEAD "docs/github-release-v0.6.0.md"` and fix any missing credits before committing and tagging
- [x] obtain explicit user approval before any commit-creating command, then commit release prep changes outside this tool
- [ ] tag the release outside this tool
- [ ] push the branch and tag outside this tool
- [ ] after tagging, re-run `npm run release:contributors -- --from v0.5.0 --to v0.6.0 "docs/github-release-v0.6.0.md"` as final verification before dispatching publish.yml
- [ ] create the GitHub release outside this tool

## Authorized trusted OIDC release actions

- [ ] with an explicit user release request, run `scripts/publish-release.mjs v0.6.0 --dry-run` and review the exact tag, body, package, and tarball evidence
- [ ] dispatch the trusted `publish.yml` workflow only when the authenticated GitHub identity is permitted, from verified `main`, with the exact release tag in both `release_tag` and `confirmation` fields
- [ ] inspect the verified package plan and confirm the audited contributor evidence and exact public-body/package evidence before approval
- [ ] approve the protected `npm-release` environment deployment only with an eligible authenticated GitHub identity; required reviewers and the `main` deployment-branch restriction remain enforced and must never be bypassed or disabled; because the repository has a single maintainer, `npm-release` has `prevent_self_review` off, so record which identity dispatched and which approved, and note any self-approval explicitly in the release checklist
- [ ] if GitHub rejects the identity's dispatch or approval, escalate to an eligible human; never bypass or disable protection
- [ ] apart from the first version of `pi-roam-context-cap`, let the workflow publish through npm OIDC only; never run local `npm publish` or use legacy npm token/OTP credentials
- [ ] after verified workflow publication success, wait five minutes before post-publish registry/package-page or npm-install verification

## After publishing

- [ ] `release` has exactly one new commit, "v0.6.0, from `<commit>`", with the commit of the tag
- [ ] a clean `npm install --ignore-scripts pi-roam-plugins@0.6.0` contains the eight plugins. All packages but `pi-roam-context-cap` have provenance
- [ ] Diego's Pi, which follows `@release`, offers the update on its Plugins page
- [ ] propose a row for `context-cap` in the community directory

<!-- prepare-release:packages [["pi-roam-code-reviewer","0.1.4"],["pi-roam-context-cap","0.1.0"],["pi-roam-contrarian","0.1.4"],["pi-roam-developer","0.1.4"],["pi-roam-notify","0.3.1"],["pi-roam-oracle","0.1.4"],["pi-roam-quote-reply","0.1.1"],["pi-roam-scheduler","0.1.4"],["pi-roam-plugins","0.6.0"]] -->
