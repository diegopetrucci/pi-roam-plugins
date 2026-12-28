# Publish checklist — v0.2.0

## Status and scope

**Published on 2026-12-28.** All 7 packages are verified on npm; see "Publication record" below.

7 packages: five new ones, `scheduler` (README only) and the collection. Public title: **Second opinions, code review, a developer and notifications for Pi Roam**.

`publish.yml` can't create a package on npm, so the five new ones are published by hand from the tag. The workflow then publishes `pi-roam-scheduler` and `pi-roam-plugins`, and skips the five.

## Target package versions

- [x] `pi-roam-code-reviewer@0.1.0`
- [x] `pi-roam-contrarian@0.1.0`
- [x] `pi-roam-developer@0.1.0`
- [x] `pi-roam-notify@0.1.0`
- [x] `pi-roam-oracle@0.1.0`
- [x] `pi-roam-scheduler@0.1.1`
- [x] `pi-roam-plugins@0.2.0`

## Validation evidence

- [x] `prepare-release --write` selected 7 packages; a dry-run after it reports changelog action `keep` for all 7 and 4 documents preserved.
- [x] Changelog placeholders replaced in all 7 CHANGELOG.md files, and the notes checked against the code by an independent review; its corrections are in.
- [x] `npm run ci` passed: 181 tests, 0 failed.
- [x] The plugins' server tests pass on Pi Roam 1.10.0, 1.11.0 and 1.12.0.
- [x] GitHub CI passed on the release PR.
- [x] Contributor audit of `v0.1.0..v0.2.0` passed (no external contributors).

Observed 2026-12-28 on Node 26.15.1.

## Agent-safe follow-up actions

- [x] run `npm run release:contributors -- --from v0.1.0 --to HEAD "docs/github-release-v0.2.0.md"` and fix any missing credits before committing and tagging
- [x] obtain explicit user approval before any commit-creating command, then commit release prep changes outside this tool
- [x] tag the release outside this tool
- [x] push the branch and tag outside this tool
- [x] after tagging, re-run `npm run release:contributors -- --from v0.1.0 --to v0.2.0 "docs/github-release-v0.2.0.md"` as final verification before dispatching publish.yml
- [x] create the GitHub release outside this tool

## Before the workflow

After the prep PR is merged, tagged and released on GitHub with the whole of `docs/github-release-v0.2.0.md` as its text:

- [x] test the merged plugins in a Pi with real models: on 2026-12-28, in the Mac app with Pi Roam 1.12.0, `main` at `6c78f50` loaded over the earlier install. `developer` (Claude Opus 5.6) finished a small task, and its write and edit tools refused four paths outside its folder, one absolute and two through a link. `code-reviewer` (another provider's GPT model) had reviewed #12 and these notes
- [x] Diego: from a clean checkout of tag `v0.2.0`, run `npm login`, then publish the five new packages:

  ```bash
  npm publish --ignore-scripts --access public --workspace pi-roam-code-reviewer
  npm publish --ignore-scripts --access public --workspace pi-roam-contrarian
  npm publish --ignore-scripts --access public --workspace pi-roam-developer
  npm publish --ignore-scripts --access public --workspace pi-roam-notify
  npm publish --ignore-scripts --access public --workspace pi-roam-oracle
  ```

- [x] Diego: on npmjs.com, delete the trusted publishers of `pi-roam-scheduler` and `pi-roam-plugins` and add them again. They were set up on 2026-12-25 and never used, and npm drops one that isn't used within about two days
- [x] re-run `scripts/publish-release.mjs v0.2.0 --dry-run`: it skips the five and publishes `pi-roam-scheduler` and `pi-roam-plugins`
- [x] leave the five new packages without a trusted publisher until their next release, for the same reason
- [x] merge nothing into `main` until the workflow has finished

## Authorized trusted OIDC release actions

- [x] with an explicit user release request, run `scripts/publish-release.mjs v0.2.0 --dry-run` and review the exact tag, body, package, and tarball evidence
- [x] dispatch the trusted `publish.yml` workflow only when the authenticated GitHub identity is permitted, from verified `main`, with the exact release tag in both `release_tag` and `confirmation` fields
- [x] inspect the verified package plan and confirm the audited contributor evidence and exact public-body/package evidence before approval
- [x] approve the protected `npm-release` environment deployment only with an eligible authenticated GitHub identity; required reviewers and the `main` deployment-branch restriction remain enforced and must never be bypassed or disabled; because the repository has a single maintainer, `npm-release` has `prevent_self_review` off, so record which identity dispatched and which approved, and note any self-approval explicitly in the release checklist. `diegopetrucci` dispatched and approved the run
- [x] if GitHub rejects the identity's dispatch or approval, escalate to an eligible human; never bypass or disable protection (not needed)
- [x] apart from the five first versions, let the workflow publish through npm OIDC only; never run local `npm publish` or use legacy npm token/OTP credentials
- [x] after verified workflow publication success, wait five minutes before post-publish registry/package-page or npm-install verification

## Publication record

- **Preparation and tag:** prep PR [#14](https://github.com/diegopetrucci/pi-roam-plugins/pull/14) merged as `a338a9c`, with a tree identical to the PR head. CI and CodeQL passed on the merge commit. Annotated tag `v0.2.0` points to it.
- **GitHub release:** [v0.2.0](https://github.com/diegopetrucci/pi-roam-plugins/releases/tag/v0.2.0), published 2026-12-28T11:58:51Z from `docs/github-release-v0.2.0.md`.
- **By hand:** the maintainer published the five new packages between 12:25 and 12:27 UTC. They have no provenance, as expected for a manual first publish. Each showed only `0.0.0-stage` for some minutes. A dry run then skipped the five as matching the tag, and planned the other two.
- **Trusted publishers:** the maintainer deleted and re-added those of `pi-roam-scheduler` and `pi-roam-plugins` just before the run ("Pending validation", about two days to be used). The five new packages have none yet: add each right before the package's next release.
- **Run [52294804553](https://github.com/diegopetrucci/pi-roam-plugins/actions/runs/52294804553)** (from `a338a9c`): skipped the five and published `pi-roam-scheduler@0.1.1` at 13:08 UTC and `pi-roam-plugins@0.2.0` at 13:11 UTC.
- **Verification** (after five minutes): `latest` is the target version for all 7, a new dry run reports 7 `skip`, the two packages from the workflow have provenance, and a clean `npm install --ignore-scripts pi-roam-plugins@0.2.0` contains the six plugins.

<!-- prepare-release:packages [["pi-roam-code-reviewer","0.1.0"],["pi-roam-contrarian","0.1.0"],["pi-roam-developer","0.1.0"],["pi-roam-notify","0.1.0"],["pi-roam-oracle","0.1.0"],["pi-roam-scheduler","0.1.1"],["pi-roam-plugins","0.2.0"]] -->
