# Publish checklist — v0.7.0

## Status and scope

**Not published yet.** Diego approved the release on 2027-01-02. Public title: **Advisers in the background, and two new plugins**.

8 packages:

- `pi-roam-oracle`, `-contrarian`, `-code-reviewer` and `-developer` 0.2.0: they work in the background ([#48](https://github.com/diegopetrucci/pi-roam-plugins/pull/48), [#49](https://github.com/diegopetrucci/pi-roam-plugins/pull/49)). Breaking for scripts that use the report the call returned, so new minor versions.
- `pi-roam-gnosis` 0.1.0 ([#39](https://github.com/diegopetrucci/pi-roam-plugins/pull/39)) and `pi-roam-pause-compaction` 0.1.0 ([#47](https://github.com/diegopetrucci/pi-roam-plugins/pull/47), [#50](https://github.com/diegopetrucci/pi-roam-plugins/pull/50)): new plugins, and their first versions on npm.
- `pi-roam-notify` 0.3.2: fixes to the text of notifications ([#45](https://github.com/diegopetrucci/pi-roam-plugins/pull/45), [#46](https://github.com/diegopetrucci/pi-roam-plugins/pull/46)).
- `pi-roam-plugins` 0.7.0: the collection.

`pi-roam-context-cap`, `pi-roam-quote-reply` and `pi-roam-scheduler` have no changes since v0.6.0 and keep their versions.

`publish.yml` can't create a package on npm, so Diego publishes `pi-roam-gnosis` and `pi-roam-pause-compaction` by hand from the tag, and the workflow skips them. The workflow publishes the other 6.

## Target package versions

- [ ] `pi-roam-code-reviewer@0.2.0`
- [ ] `pi-roam-contrarian@0.2.0`
- [ ] `pi-roam-developer@0.2.0`
- [ ] `pi-roam-gnosis@0.1.0`
- [ ] `pi-roam-notify@0.3.2`
- [ ] `pi-roam-oracle@0.2.0`
- [ ] `pi-roam-pause-compaction@0.1.0`
- [ ] `pi-roam-plugins@0.7.0`

## Validation evidence

- [x] `prepare-release --write` selected 8 packages, with v0.6.0 as the previous release. A dry run after it reports changelog action `keep` for all 8.
- [x] Changelog placeholders replaced in all 8 CHANGELOG.md files.
- [x] `npm run ci` passed: 466 tests, 0 failed.
- [x] Contributor audit of `v0.6.0..HEAD` passed on the release branch (no external contributors).
- [x] The pictures of the four advisers show the new flow. They were taken with scripted models.
- [x] Update from v0.6.0 in a throwaway Pi on Pi Roam 1.12.0, with no sign-in, a local stand-in for Claude's API and the desktop channel off. The Pi followed `@release` of a local copy of that branch. All ten plugins loaded at the expected versions. The notification settings and the cap were kept.
- [x] In that Pi, a conversation of 305,000 tokens from before the update wasn't compacted by the update itself. After its next answer it was compacted once, in the pause, from the cache. What the person wrote was in the summary word for word, and the next pause didn't compact it again.
- [x] `context-cap` and `pause-compaction` together: a conversation that reached 425,000 tokens in the middle of work was compacted once, by the cap. It then had 125,000, and the pause after it did nothing. In another one 205,000 tokens were left after the cap's compaction, more than the size set for pauses, so the pause compacted it again, as it should.
- [x] The oracle answered in the background and its report started a new turn. With `wait: true`, the contrarian answered in the call.
- [x] In a folder with `.gnosis`, the agent got gnosis's lines and found an entry with `gn` 0.5.9. In sessions without one it didn't.
- [ ] GitHub CI passed on the release PR.

"Keep cache warm" was off in that Pi, and its cache lived 75 seconds, so that a pause was short. The token counts were the stand-in's. Not tried: the update on Pi Roam 1.10.0 and 1.11.0, and Claude through GitHub Copilot. What was tried with real models is in the pull requests and in the release text.

Observed 2027-01-02 on Node 26.15.1.

## Before the workflow

- [ ] the prep PR's merge commit on `main` is tagged, and the GitHub release has the whole of `docs/github-release-v0.7.0.md` as its text
- [ ] Diego: publish the two new packages from a clean clone of the tag. `npm login` is only needed if `npm whoami` fails:

  ```bash
  git clone --depth 1 --branch v0.7.0 https://github.com/diegopetrucci/pi-roam-plugins.git ~/roam-v0.7.0
  cd ~/roam-v0.7.0
  npm whoami || npm login
  npm publish --ignore-scripts --access public --workspace pi-roam-gnosis --dry-run
  npm publish --ignore-scripts --access public --workspace pi-roam-gnosis
  npm view pi-roam-gnosis version
  npm publish --ignore-scripts --access public --workspace pi-roam-pause-compaction --dry-run
  npm publish --ignore-scripts --access public --workspace pi-roam-pause-compaction
  npm view pi-roam-pause-compaction version
  ```

- [ ] `npm view` shows `0.1.0` for both. For some minutes it may show an error 404 or `0.0.0-stage`
- [ ] run `scripts/publish-release.mjs v0.7.0 --dry-run` from a full clone: it skips the two new packages and publishes the other 6. Don't dispatch the workflow before it does
- [ ] add no trusted publisher for the two new packages yet. npm drops one that isn't used within about two days, and this run skips them. Add each right before that plugin's next release. The same still holds for `pi-roam-context-cap`
- [ ] after the prep PR, merge nothing into `main` until the workflow has finished

## Agent-safe follow-up actions

- [ ] run `npm run release:contributors -- --from v0.6.0 --to HEAD "docs/github-release-v0.7.0.md"` and fix any missing credits before committing and tagging
- [ ] obtain explicit user approval before any commit-creating command, then commit release prep changes outside this tool
- [ ] tag the release outside this tool
- [ ] push the branch and tag outside this tool
- [ ] after tagging, re-run `npm run release:contributors -- --from v0.6.0 --to v0.7.0 "docs/github-release-v0.7.0.md"` as final verification before dispatching publish.yml
- [ ] create the GitHub release outside this tool

## Authorized trusted OIDC release actions

- [ ] with an explicit user release request, run `scripts/publish-release.mjs v0.7.0 --dry-run` and review the exact tag, body, package, and tarball evidence
- [ ] dispatch the trusted `publish.yml` workflow only when the authenticated GitHub identity is permitted, from verified `main`, with the exact release tag in both `release_tag` and `confirmation` fields
- [ ] inspect the verified package plan and confirm the audited contributor evidence and exact public-body/package evidence before approval
- [ ] approve the protected `npm-release` environment deployment only with an eligible authenticated GitHub identity; required reviewers and the `main` deployment-branch restriction remain enforced and must never be bypassed or disabled; because the repository has a single maintainer, `npm-release` has `prevent_self_review` off, so record which identity dispatched and which approved, and note any self-approval explicitly in the release checklist
- [ ] if GitHub rejects the identity's dispatch or approval, escalate to an eligible human; never bypass or disable protection
- [ ] apart from the first versions of `pi-roam-gnosis` and `pi-roam-pause-compaction`, let the workflow publish through npm OIDC only; never run local `npm publish` or use legacy npm token/OTP credentials
- [ ] after verified workflow publication success, wait five minutes before post-publish registry/package-page or npm-install verification

## After publishing

- [ ] `release` has exactly one new commit, "v0.7.0, from `<commit>`", with the commit of the tag
- [ ] a clean `npm install --ignore-scripts pi-roam-plugins@0.7.0` contains the ten plugins. All packages but the two new ones have provenance
- [ ] Diego's Pi, which follows `@release`, offers the update on its Plugins page
- [ ] propose rows for `gnosis` and `pause-compaction` in the community directory

<!-- prepare-release:packages [["pi-roam-code-reviewer","0.2.0"],["pi-roam-contrarian","0.2.0"],["pi-roam-developer","0.2.0"],["pi-roam-gnosis","0.1.0"],["pi-roam-notify","0.3.2"],["pi-roam-oracle","0.2.0"],["pi-roam-pause-compaction","0.1.0"],["pi-roam-plugins","0.7.0"]] -->
