# Publish checklist — v0.4.0

## Status and scope

**Draft, not approved.** Diego decides on merging the release PR, the tag, the GitHub release and the publication. Public title: **A click on a notification opens its session**.

7 packages, all of which differ from npm:

- `pi-roam-notify` 0.3.0: a click opens the session, groups on macOS, the session's link in ntfy notifications ([#25](https://github.com/diegopetrucci/pi-roam-plugins/pull/25)), and text fixes ([#29](https://github.com/diegopetrucci/pi-roam-plugins/pull/29)).
- `pi-roam-plugins` 0.4.0: the collection.
- `pi-roam-code-reviewer`, `-contrarian`, `-developer`, `-oracle` and `-scheduler` 0.1.3: nothing for users. [#28](https://github.com/diegopetrucci/pi-roam-plugins/pull/28) changed the install text in their READMEs. A README is part of the npm package, so `prepare-release` selects them.

All 7 packages exist on npm and have a trusted publisher that has been used, so nothing is published by hand.

## Target package versions

- [ ] `pi-roam-code-reviewer@0.1.3`
- [ ] `pi-roam-contrarian@0.1.3`
- [ ] `pi-roam-developer@0.1.3`
- [ ] `pi-roam-notify@0.3.0`
- [ ] `pi-roam-oracle@0.1.3`
- [ ] `pi-roam-scheduler@0.1.3`
- [ ] `pi-roam-plugins@0.4.0`

## Validation evidence

- [x] `prepare-release --write` selected 7 packages, with v0.3.1 as the previous release.
- [x] Changelog placeholders replaced in all 7 CHANGELOG.md files.
- [x] `npm run ci` passed.
- [x] Contributor audit of `v0.3.1..HEAD` passed on the release branch (no external contributors).
- [x] Update from v0.3.1 in a throwaway Pi on Pi Roam 1.12.0, with a scripted model, the desktop channel off and a local stand-in for ntfy. The Pi followed `@release` of a local copy of that branch. The commands of `publish.yml`'s last step, run by hand, added this release to it as one commit. The Pi offered the update, and all six plugins loaded at their new versions. The notification settings were kept. This was before [#29](https://github.com/diegopetrucci/pi-roam-plugins/pull/29) came in, which changes only how an answer's text is made plain.
- [x] In that Pi, with a made-up public host: v0.3.1 sent no link to ntfy, 0.3.0 sent `https://<host>/at/w/<session id>`. Without a public host it sent none.
- [x] In that Pi: a source added as `@v0.3.1` has to be removed before `@release` can be added. The settings are kept.
- [x] [#25](https://github.com/diegopetrucci/pi-roam-plugins/pull/25): on 2026-12-30, a real click by Diego on his Mac moved the real Pi Roam app from Home to the session.
- [ ] GitHub CI passed on the release PR.

Not tried: a tap on a real phone, Linux, Windows, remote access through Radius, and Pi Roam 1.10.

Observed 2026-12-31 on Node 26.15.1.

## Before the workflow

- [x] [#29](https://github.com/diegopetrucci/pi-roam-plugins/pull/29) (text fixes in `notify`) is merged: `main` is in the release branch, its changelog text is in the changelogs and the release text, and `npm run ci` passed again
- [ ] The date of the new changelog entries is the day of the release (now 2026-12-31)
- [ ] Diego: approve merging the release PR once its checks pass, the tag, the GitHub release and the dispatch of `publish.yml`. He approves `npm-release` himself
- [ ] the prep PR's merge commit on `main` is tagged, and the GitHub release has the whole of `docs/github-release-v0.4.0.md` as its text
- [ ] after the prep PR, merge nothing into `main` until the workflow has finished

## Agent-safe follow-up actions

- [ ] run `npm run release:contributors -- --from v0.3.1 --to HEAD "docs/github-release-v0.4.0.md"` and fix any missing credits before committing and tagging
- [ ] obtain explicit user approval before any commit-creating command, then commit release prep changes outside this tool
- [ ] tag the release outside this tool
- [ ] push the branch and tag outside this tool
- [ ] after tagging, re-run `npm run release:contributors -- --from v0.3.1 --to v0.4.0 "docs/github-release-v0.4.0.md"` as final verification before dispatching publish.yml
- [ ] create the GitHub release outside this tool

## Authorized trusted OIDC release actions

- [ ] with an explicit user release request, run `scripts/publish-release.mjs v0.4.0 --dry-run` and review the exact tag, body, package, and tarball evidence
- [ ] dispatch the trusted `publish.yml` workflow only when the authenticated GitHub identity is permitted, from verified `main`, with the exact release tag in both `release_tag` and `confirmation` fields
- [ ] inspect the verified package plan and confirm the audited contributor evidence and exact public-body/package evidence before approval
- [ ] approve the protected `npm-release` environment deployment only with an eligible authenticated GitHub identity; required reviewers and the `main` deployment-branch restriction remain enforced and must never be bypassed or disabled; because the repository has a single maintainer, `npm-release` has `prevent_self_review` off, so record which identity dispatched and which approved, and note any self-approval explicitly in the release checklist
- [ ] if GitHub rejects the identity's dispatch or approval, escalate to an eligible human; never bypass or disable protection
- [ ] let the workflow publish through npm OIDC only; never run local `npm publish` or use legacy npm token/OTP credentials
- [ ] after verified workflow publication success, wait five minutes before post-publish registry/package-page or npm-install verification

## After publishing: the `release` branch

`publish.yml`'s last job, "Put v0.4.0 on the release branch", runs on GitHub for the first time with this release.

- [ ] the job succeeded. If only this job failed, rerun that job alone: npm has the packages by then, and the job adds nothing when the branch already has the release
- [ ] `release` has exactly one new commit, "v0.4.0, from `<commit>`", with the commit of the tag, on top of "v0.3.1, from 9677297…"
- [ ] its files are the same as in `pi-roam-plugins@0.4.0` from npm, apart from `package.json`, which leaves out `devDependencies`, `scripts` and `files`
- [ ] Diego's Pi, which follows `@release`, offers the update on its Plugins page

<!-- prepare-release:packages [["pi-roam-code-reviewer","0.1.3"],["pi-roam-contrarian","0.1.3"],["pi-roam-developer","0.1.3"],["pi-roam-notify","0.3.0"],["pi-roam-oracle","0.1.3"],["pi-roam-scheduler","0.1.3"],["pi-roam-plugins","0.4.0"]] -->
