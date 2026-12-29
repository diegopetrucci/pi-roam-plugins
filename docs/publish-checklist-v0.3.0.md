# Publish checklist — v0.3.0

## Status and scope

**Never published to npm; v0.3.1 replaces it.** Tag `v0.3.0` (on `a6130cb`, the merge of [#23](https://github.com/diegopetrucci/pi-roam-plugins/pull/23)) and its GitHub release exist. While the publish [run 52511703729](https://github.com/diegopetrucci/pi-roam-plugins/actions/runs/52511703729) waited for approval, a click on a macOS notification was found to raise a security alert ([#24](https://github.com/diegopetrucci/pi-roam-plugins/pull/24)). Diego decided to fix that first, and the run was cancelled on 2026-12-29 before it published anything. All seven packages were then checked: none of these versions is on npm. The steps below stay as they were in the tag.

7 packages. Public title: **The agent's answer in your notifications**.

- `pi-roam-notify` 0.2.0: new behavior (#18, #20, #22), so a minor version.
- `pi-roam-scheduler` 0.1.2: a fix (#21).
- `pi-roam-plugins` 0.3.0: the collection, a minor version as `notify`'s.
- `pi-roam-code-reviewer`, `pi-roam-contrarian`, `pi-roam-developer` and `pi-roam-oracle` 0.1.2: no change to what they do. #19 raised the Pi Roam version in their `package.json`'s `devDependencies`, so their packages differ from 0.1.1 on npm, and `prepare-release` refuses to leave a changed package out.

All 7 packages exist on npm and have a trusted publisher that has been used, so nothing is published by hand.

## Target package versions

- [ ] `pi-roam-code-reviewer@0.1.2`
- [ ] `pi-roam-contrarian@0.1.2`
- [ ] `pi-roam-developer@0.1.2`
- [ ] `pi-roam-notify@0.2.0`
- [ ] `pi-roam-oracle@0.1.2`
- [ ] `pi-roam-scheduler@0.1.2`
- [ ] `pi-roam-plugins@0.3.0`

## Validation evidence

- [x] `prepare-release --write` selected 7 packages; a dry-run after it reports changelog action `keep` for all 7 and 4 documents preserved.
- [x] Changelog placeholders replaced in all 7 CHANGELOG.md files, and the notes checked against the merged code.
- [x] `npm run ci` passed: 229 tests, 0 failed.
- [x] Contributor audit of `v0.2.1..HEAD` passed on the release branch (no external contributors).
- [x] Update from v0.2.1 in a throwaway Pi on Pi Roam 1.12.0, by changing the git source's tag in `pi.json` to this branch, with scripted models. The desktop channel was off, and a local stand-in received what goes to ntfy:
  - all six plugins loaded at their new versions;
  - the settings were kept (desktop off, the made-up ntfy topic), and **Show the answer** was on;
  - the same session's notification said "Ready for input" before the update and the start of the answer after it, a Private session's "Ready for input", and with **Show the answer** off "Ready for input" again;
  - a schedule made before the update kept its plan, and its prompt was sent by hand.
- [ ] GitHub CI passed on the release PR.

Observed 2026-12-29 on Node 26.15.1.

## Before tagging

Diego has seen the notifications on his Mac. Not tried: Linux, Windows, and a real phone with an answer's text.

Left open by [#18](https://github.com/diegopetrucci/pi-roam-plugins/pull/18), and checked on Diego's Mac on 2026-12-29 through macOS's log, not by eye:

- [x] Diego chose **Allow** for "Pi", at 07:31, and notifications since then go through the app
- [x] the permission stayed when the app was rebuilt, on `9fa292f`
- [x] the badge is copied for each repeated notification, and the app stays intact, on `9fa292f`

Checked by Diego on his Mac on 2026-12-29:

- [x] he is happy with how the notifications look. His screenshot shows one from the app with Pi's icon, a green check and an answer's text, beside the old look; it shows no red mark
- [x] a click brings the Pi Roam app forward

Before the release:

- [x] Diego: decide whether the release waits for a look on a real phone, Linux or Windows. It doesn't: he approved it knowing that these weren't tried
- [x] if a fix is merged first, amend the notes (not needed: `main` is still at `9fa292f`)
- [x] set the date in the newest entry of the 7 CHANGELOG.md files to the day of the release: 2026-12-29
- [x] Diego: approve merging the release PR once its checks pass
- [x] Diego: approve the tag and the GitHub release. The merge commit on `main` is tagged, and the GitHub release has the whole of `docs/github-release-v0.3.0.md` as its text
- [x] Diego: approve the dispatch of `publish.yml`. He approves `npm-release` himself
- [ ] after the prep PR, merge nothing into `main` until the workflow has finished

## Agent-safe follow-up actions

- [x] run `npm run release:contributors -- --from v0.2.1 --to HEAD "docs/github-release-v0.3.0.md"` and fix any missing credits before committing and tagging
- [x] obtain explicit user approval before any commit-creating command, then commit release prep changes outside this tool
- [ ] tag the release outside this tool
- [ ] push the branch and tag outside this tool
- [ ] after tagging, re-run `npm run release:contributors -- --from v0.2.1 --to v0.3.0 "docs/github-release-v0.3.0.md"` as final verification before dispatching publish.yml
- [ ] create the GitHub release outside this tool

## Authorized trusted OIDC release actions

- [ ] with an explicit user release request, run `scripts/publish-release.mjs v0.3.0 --dry-run` and review the exact tag, body, package, and tarball evidence
- [ ] dispatch the trusted `publish.yml` workflow only when the authenticated GitHub identity is permitted, from verified `main`, with the exact release tag in both `release_tag` and `confirmation` fields
- [ ] inspect the verified package plan and confirm the audited contributor evidence and exact public-body/package evidence before approval
- [ ] approve the protected `npm-release` environment deployment only with an eligible authenticated GitHub identity; required reviewers and the `main` deployment-branch restriction remain enforced and must never be bypassed or disabled; because the repository has a single maintainer, `npm-release` has `prevent_self_review` off, so record which identity dispatched and which approved, and note any self-approval explicitly in the release checklist
- [ ] if GitHub rejects the identity's dispatch or approval, escalate to an eligible human; never bypass or disable protection
- [ ] let the workflow publish through npm OIDC only; never run local `npm publish` or use legacy npm token/OTP credentials
- [ ] after verified workflow publication success, wait five minutes before post-publish registry/package-page or npm-install verification

<!-- prepare-release:packages [["pi-roam-code-reviewer","0.1.2"],["pi-roam-contrarian","0.1.2"],["pi-roam-developer","0.1.2"],["pi-roam-notify","0.2.0"],["pi-roam-oracle","0.1.2"],["pi-roam-scheduler","0.1.2"],["pi-roam-plugins","0.3.0"]] -->
