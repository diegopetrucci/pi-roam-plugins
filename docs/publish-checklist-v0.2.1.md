# Publish checklist — v0.2.1

## Status and scope

**Published on 2026-12-28.** All 6 packages are verified on npm, with provenance; see "Publication record" below. Steps left unticked are the ones this record has no evidence for.

6 packages: the five first published by hand in v0.2.0, and the collection. No plugin changes. The release exists to use the five packages' new trusted publishers, since npm drops one that isn't used within about two days. Public title: **v0.2.0 again, with npm provenance**.

## Target package versions

- [x] `pi-roam-code-reviewer@0.1.1`
- [x] `pi-roam-contrarian@0.1.1`
- [x] `pi-roam-developer@0.1.1`
- [x] `pi-roam-notify@0.1.1`
- [x] `pi-roam-oracle@0.1.1`
- [x] `pi-roam-plugins@0.2.1`

## Validation evidence

- [x] `prepare-release --write` selected 6 packages; a dry-run after it reports changelog action `keep` for all 6 and 4 documents preserved. `pi-roam-scheduler` is unchanged and not selected.
- [x] Compared with v0.2.0, the plugins differ only in `package.json`, `plugin.json` and `CHANGELOG.md`.
- [x] `npm run ci` passed: 181 tests, 0 failed.
- [x] GitHub CI passed on the release PR.
- [x] Contributor audit of `v0.2.0..v0.2.1` passed. This run was made after publication.

Observed 2026-12-28 on Node 26.15.1.

## Agent-safe follow-up actions

- [ ] run `npm run release:contributors -- --from v0.2.0 --to HEAD "docs/github-release-v0.2.1.md"` and fix any missing credits before committing and tagging
- [ ] obtain explicit user approval before any commit-creating command, then commit release prep changes outside this tool
- [x] tag the release outside this tool
- [x] push the branch and tag outside this tool
- [ ] after tagging, re-run `npm run release:contributors -- --from v0.2.0 --to v0.2.1 "docs/github-release-v0.2.1.md"` as final verification before dispatching publish.yml
- [x] create the GitHub release outside this tool

## Before the workflow

After the prep PR is merged, its merge commit on `main` is tagged, and the GitHub release has the whole of `docs/github-release-v0.2.1.md` as its text:

- [ ] Diego: once the release is tagged, add the trusted publishers of the five packages, and check on npmjs.com that each shows "Pending validation":

  ```bash
  for name in code-reviewer contrarian developer notify oracle; do
    npm trust github "pi-roam-$name" --file publish.yml --repository diegopetrucci/pi-roam-plugins --environment npm-release --allow-publish --yes || break
  done
  ```

- [x] after the prep PR, merge nothing into `main` until the workflow has finished

## Authorized trusted OIDC release actions

- [ ] with an explicit user release request, run `scripts/publish-release.mjs v0.2.1 --dry-run` and review the exact tag, body, package, and tarball evidence
- [x] dispatch the trusted `publish.yml` workflow only when the authenticated GitHub identity is permitted, from verified `main`, with the exact release tag in both `release_tag` and `confirmation` fields
- [ ] inspect the verified package plan and confirm the audited contributor evidence and exact public-body/package evidence before approval
- [x] approve the protected `npm-release` environment deployment only with an eligible authenticated GitHub identity; required reviewers and the `main` deployment-branch restriction remain enforced and must never be bypassed or disabled; because the repository has a single maintainer, `npm-release` has `prevent_self_review` off, so record which identity dispatched and which approved, and note any self-approval explicitly in the release checklist. `diegopetrucci` both dispatched and approved the run, so this was a self-approval
- [x] if GitHub rejects the identity's dispatch or approval, escalate to an eligible human; never bypass or disable protection (not needed)
- [x] let the workflow publish through npm OIDC only; never run local `npm publish` or use legacy npm token/OTP credentials
- [x] after verified workflow publication success, wait five minutes before post-publish registry/package-page or npm-install verification

## Publication record

- **Preparation and tag:** prep PR [#16](https://github.com/diegopetrucci/pi-roam-plugins/pull/16) merged as `5174e23`, with a tree identical to the PR head. CI and CodeQL passed on the merge commit. Annotated tag `v0.2.1` points to it.
- **GitHub release:** [v0.2.1](https://github.com/diegopetrucci/pi-roam-plugins/releases/tag/v0.2.1), published 2026-12-28T20:53:18Z from `docs/github-release-v0.2.1.md`.
- **Trusted publishers:** npm accepted all 6 packages from the workflow through a trusted publisher, so the five new ones work. This record has no evidence that each showed "Pending validation" beforehand.
- **Run [52383416239](https://github.com/diegopetrucci/pi-roam-plugins/actions/runs/52383416239)** (from `5174e23`, first attempt): dispatched by `diegopetrucci` at 20:53 UTC and approved for `npm-release` by `diegopetrucci` (a self-approval). The publish job ran from 21:57 to 22:09 UTC, published all 6 and skipped none.
- **Verification** (after five minutes): `latest` is the target version for all 6, and a new dry run reports 6 `skip`. All 6 have provenance that names this repository, `publish.yml`, commit `5174e23` and this run. A clean `npm install --ignore-scripts pi-roam-plugins@0.2.1` contains the six plugins, and `npm audit signatures` passes on it.
- **Not in evidence:** the contributor audits before tagging and before dispatch, the approval before the release commit, a local dry run before dispatch, and the review of the plan before approval. The workflow's own dry run passed before the approval and planned all 6 packages.

<!-- prepare-release:packages [["pi-roam-code-reviewer","0.1.1"],["pi-roam-contrarian","0.1.1"],["pi-roam-developer","0.1.1"],["pi-roam-notify","0.1.1"],["pi-roam-oracle","0.1.1"],["pi-roam-plugins","0.2.1"]] -->
