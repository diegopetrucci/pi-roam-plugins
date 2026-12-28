# Publish checklist — v0.2.0

## Status and scope

7 packages: five new ones, `scheduler` (README only) and the collection. Public title: **Second opinions, code review, a developer and notifications for Pi Roam**.

`publish.yml` can't create a package on npm, so the five new ones are published by hand from the tag. The workflow then publishes `pi-roam-scheduler` and `pi-roam-plugins`, and skips the five.

## Target package versions

- [ ] `pi-roam-code-reviewer@0.1.0`
- [ ] `pi-roam-contrarian@0.1.0`
- [ ] `pi-roam-developer@0.1.0`
- [ ] `pi-roam-notify@0.1.0`
- [ ] `pi-roam-oracle@0.1.0`
- [ ] `pi-roam-scheduler@0.1.1`
- [ ] `pi-roam-plugins@0.2.0`

## Validation evidence

- [x] `prepare-release --write` selected 7 packages; a dry-run after it reports changelog action `keep` for all 7 and 4 documents preserved.
- [x] Changelog placeholders replaced in all 7 CHANGELOG.md files, and the notes checked against the code by an independent review; its corrections are in.
- [x] `npm run ci` passed: 181 tests, 0 failed.
- [x] The plugins' server tests pass on Pi Roam 1.10.0, 1.11.0 and 1.12.0.
- [x] GitHub CI passed on the release PR.
- [ ] Contributor audit of `v0.1.0..v0.2.0` passes.

Observed 2026-12-28 on Node 26.15.1.

## Agent-safe follow-up actions

- [ ] run `npm run release:contributors -- --from v0.1.0 --to HEAD "docs/github-release-v0.2.0.md"` and fix any missing credits before committing and tagging
- [ ] obtain explicit user approval before any commit-creating command, then commit release prep changes outside this tool
- [ ] tag the release outside this tool
- [ ] push the branch and tag outside this tool
- [ ] after tagging, re-run `npm run release:contributors -- --from v0.1.0 --to v0.2.0 "docs/github-release-v0.2.0.md"` as final verification before dispatching publish.yml
- [ ] create the GitHub release outside this tool

## Before the workflow

After the prep PR is merged, tagged and released on GitHub with the whole of `docs/github-release-v0.2.0.md` as its text:

- [x] test the merged plugins in a Pi with real models: on 2026-12-28, in the Mac app with Pi Roam 1.12.0, `main` at `6c78f50` loaded over the earlier install. `developer` (Claude Opus 5.6) finished a small task, and its write and edit tools refused four paths outside its folder, one absolute and two through a link. `code-reviewer` (another provider's GPT model) had reviewed #12 and these notes
- [ ] Diego: from a clean checkout of tag `v0.2.0`, run `npm login`, then publish the five new packages:

  ```bash
  npm publish --ignore-scripts --access public --workspace pi-roam-code-reviewer
  npm publish --ignore-scripts --access public --workspace pi-roam-contrarian
  npm publish --ignore-scripts --access public --workspace pi-roam-developer
  npm publish --ignore-scripts --access public --workspace pi-roam-notify
  npm publish --ignore-scripts --access public --workspace pi-roam-oracle
  ```

- [ ] Diego: on npmjs.com, delete the trusted publishers of `pi-roam-scheduler` and `pi-roam-plugins` and add them again. They were set up on 2026-12-25 and never used, and npm drops one that isn't used within about two days
- [ ] re-run `scripts/publish-release.mjs v0.2.0 --dry-run`: it skips the five and publishes `pi-roam-scheduler` and `pi-roam-plugins`
- [ ] leave the five new packages without a trusted publisher until their next release, for the same reason
- [ ] merge nothing into `main` until the workflow has finished

## Authorized trusted OIDC release actions

- [ ] with an explicit user release request, run `scripts/publish-release.mjs v0.2.0 --dry-run` and review the exact tag, body, package, and tarball evidence
- [ ] dispatch the trusted `publish.yml` workflow only when the authenticated GitHub identity is permitted, from verified `main`, with the exact release tag in both `release_tag` and `confirmation` fields
- [ ] inspect the verified package plan and confirm the audited contributor evidence and exact public-body/package evidence before approval
- [ ] approve the protected `npm-release` environment deployment only with an eligible authenticated GitHub identity; required reviewers and the `main` deployment-branch restriction remain enforced and must never be bypassed or disabled; because the repository has a single maintainer, `npm-release` has `prevent_self_review` off, so record which identity dispatched and which approved, and note any self-approval explicitly in the release checklist
- [ ] if GitHub rejects the identity's dispatch or approval, escalate to an eligible human; never bypass or disable protection
- [ ] apart from the five first versions, let the workflow publish through npm OIDC only; never run local `npm publish` or use legacy npm token/OTP credentials
- [ ] after verified workflow publication success, wait five minutes before post-publish registry/package-page or npm-install verification

<!-- prepare-release:packages [["pi-roam-code-reviewer","0.1.0"],["pi-roam-contrarian","0.1.0"],["pi-roam-developer","0.1.0"],["pi-roam-notify","0.1.0"],["pi-roam-oracle","0.1.0"],["pi-roam-scheduler","0.1.1"],["pi-roam-plugins","0.2.0"]] -->
