# Publish checklist — v0.3.1

## Status and scope

**Published on 2026-12-29.** All 7 packages are verified on npm, with provenance; see "Publication record" below. The step left unticked is the one this record has no evidence for.

It replaces v0.3.0, which was tagged and released on GitHub but never published to npm: a click on a macOS notification could raise a security alert. It contains everything of v0.3.0 and that fix ([#24](https://github.com/diegopetrucci/pi-roam-plugins/pull/24)). Public title: **The agent's answer in your notifications**, as for v0.3.0.

7 packages, all of which differ from npm:

- `pi-roam-notify` 0.2.1: the fix. Its 0.2.0 is only in the tag `v0.3.0`.
- `pi-roam-plugins` 0.3.1: the collection.
- The other five keep 0.1.2 from v0.3.0. That version was never published, and nothing in them has changed since. `pi-roam-scheduler` has a fix ([#21](https://github.com/diegopetrucci/pi-roam-plugins/pull/21)); the other four have no changes for users.

All 7 packages exist on npm and have a trusted publisher that has been used, so nothing is published by hand. They don't depend on each other: the collection contains the plugins.

## Target package versions

- [x] `pi-roam-code-reviewer@0.1.2`
- [x] `pi-roam-contrarian@0.1.2`
- [x] `pi-roam-developer@0.1.2`
- [x] `pi-roam-notify@0.2.1`
- [x] `pi-roam-oracle@0.1.2`
- [x] `pi-roam-scheduler@0.1.2`
- [x] `pi-roam-plugins@0.3.1`

## Validation evidence

- [x] `prepare-release --write` selected 7 packages, with v0.2.1 as the previous release; a dry-run after it reports changelog action `keep` for all 7 and 4 documents preserved.
- [x] Changelog placeholders replaced in the 2 CHANGELOG.md files with a new entry.
- [x] `npm run ci` passed: 229 tests, 0 failed.
- [x] Compared with v0.3.0, the shipped plugins differ only in `notify`: `mac-app.ts` (#24), its version, its changelog and a sentence in its README. What `docs/publish-checklist-v0.3.0.md` records about v0.3.0 therefore holds for the rest.
- [x] #24: the plugin's app, opened by hand on Diego's Mac, raised no alert with the fix and raised it without. Not checked by a real click on a notification.
- [x] Contributor audit of `v0.2.1..HEAD` passed on the release branch (no external contributors).
- [x] Update from v0.2.1 in a throwaway Pi on Pi Roam 1.12.0, by changing the git source's tag in `pi.json` to this branch, with a scripted model, the desktop channel off and a local stand-in for ntfy: all six plugins loaded at their new versions, the made-up ntfy topic was kept, **Show the answer** was on, and the same session's notification went from "Ready for input" to the start of the answer.
- [x] GitHub CI passed on the release PR.

Not tried: Linux, Windows, and a real phone with an answer's text. Diego approved the release knowing that.

Observed 2026-12-29 on Node 26.15.1.

## Before the workflow

- [x] Diego: approve merging the release PR once its checks pass, the tag, the GitHub release and the dispatch of `publish.yml`. He approves `npm-release` himself
- [x] the prep PR's merge commit on `main` is tagged, and the GitHub release has the whole of `docs/github-release-v0.3.1.md` as its text
- [x] after the prep PR, merge nothing into `main` until the workflow has finished

## Agent-safe follow-up actions

- [x] run `npm run release:contributors -- --from v0.2.1 --to HEAD "docs/github-release-v0.3.1.md"` and fix any missing credits before committing and tagging
- [x] obtain explicit user approval before any commit-creating command, then commit release prep changes outside this tool
- [x] tag the release outside this tool
- [x] push the branch and tag outside this tool
- [x] after tagging, re-run `npm run release:contributors -- --from v0.2.1 --to v0.3.1 "docs/github-release-v0.3.1.md"` as final verification before dispatching publish.yml
- [x] create the GitHub release outside this tool

## Authorized trusted OIDC release actions

- [x] with an explicit user release request, run `scripts/publish-release.mjs v0.3.1 --dry-run` and review the exact tag, body, package, and tarball evidence
- [x] dispatch the trusted `publish.yml` workflow only when the authenticated GitHub identity is permitted, from verified `main`, with the exact release tag in both `release_tag` and `confirmation` fields
- [ ] inspect the verified package plan and confirm the audited contributor evidence and exact public-body/package evidence before approval
- [x] approve the protected `npm-release` environment deployment only with an eligible authenticated GitHub identity; required reviewers and the `main` deployment-branch restriction remain enforced and must never be bypassed or disabled; because the repository has a single maintainer, `npm-release` has `prevent_self_review` off, so record which identity dispatched and which approved, and note any self-approval explicitly in the release checklist. `diegopetrucci` both dispatched and approved the run, so this was a self-approval
- [x] if GitHub rejects the identity's dispatch or approval, escalate to an eligible human; never bypass or disable protection (not needed)
- [x] let the workflow publish through npm OIDC only; never run local `npm publish` or use legacy npm token/OTP credentials
- [x] after verified workflow publication success, wait five minutes before post-publish registry/package-page or npm-install verification

## Publication record

- **Preparation and tag:** prep PR [#26](https://github.com/diegopetrucci/pi-roam-plugins/pull/26) merged as `9677297`, with a tree identical to the PR head. CI and CodeQL passed on the merge commit. Annotated tag `v0.3.1` points to it.
- **GitHub release:** [v0.3.1](https://github.com/diegopetrucci/pi-roam-plugins/releases/tag/v0.3.1), published 2026-12-29T12:34:00Z from `docs/github-release-v0.3.1.md`. The [v0.3.0](https://github.com/diegopetrucci/pi-roam-plugins/releases/tag/v0.3.0) release now says at its top that it isn't on npm and to use v0.3.1.
- **Before the dispatch:** the contributor audit of `v0.2.1..v0.3.1` passed, and a local dry run planned exactly the 7 packages above, all to publish.
- **Run [52521668324](https://github.com/diegopetrucci/pi-roam-plugins/actions/runs/52521668324)** (from `9677297`, first attempt): dispatched by `diegopetrucci` at 12:34 UTC and approved for `npm-release` by `diegopetrucci` (a self-approval). The publish job ran from 12:59 to 13:15 UTC, published all 7 and skipped none. `main` stayed at `9677297` until it had finished.
- **Verification** (after five minutes): `latest` is the target version for all 7, and a new dry run reports 7 `skip`. All 7 have provenance that names this repository, `publish.yml`, commit `9677297` and this run. A clean `npm install --ignore-scripts pi-roam-plugins@0.3.1` contains the six plugins, and `npm audit signatures` passes on it.
- **In a Pi:** Diego's own Pi, in the Mac app, was moved from the git tag `v0.2.1` to `v0.3.1`. All six plugins loaded at their new versions.
- **Not in evidence:** the review of the workflow's plan before the approval. The workflow's own dry run passed before it.

<!-- prepare-release:packages [["pi-roam-code-reviewer","0.1.2"],["pi-roam-contrarian","0.1.2"],["pi-roam-developer","0.1.2"],["pi-roam-notify","0.2.1"],["pi-roam-oracle","0.1.2"],["pi-roam-scheduler","0.1.2"],["pi-roam-plugins","0.3.1"]] -->
