# Publish checklist — v0.2.1

## Status and scope

6 packages: the five first published by hand in v0.2.0, and the collection. No plugin changes. The release exists to use the five packages' new trusted publishers, since npm drops one that isn't used within about two days. Public title: **v0.2.0 again, with npm provenance**.

## Target package versions

- [ ] `pi-roam-code-reviewer@0.1.1`
- [ ] `pi-roam-contrarian@0.1.1`
- [ ] `pi-roam-developer@0.1.1`
- [ ] `pi-roam-notify@0.1.1`
- [ ] `pi-roam-oracle@0.1.1`
- [ ] `pi-roam-plugins@0.2.1`

## Validation evidence

- [x] `prepare-release --write` selected 6 packages; a dry-run after it reports changelog action `keep` for all 6 and 4 documents preserved. `pi-roam-scheduler` is unchanged and not selected.
- [x] Compared with v0.2.0, the plugins differ only in `package.json`, `plugin.json` and `CHANGELOG.md`.
- [x] `npm run ci` passed: 181 tests, 0 failed.
- [ ] GitHub CI passes on the release PR.
- [ ] Contributor audit of `v0.2.0..v0.2.1` passes.

Observed 2026-12-28 on Node 26.15.1.

## Agent-safe follow-up actions

- [ ] run `npm run release:contributors -- --from v0.2.0 --to HEAD "docs/github-release-v0.2.1.md"` and fix any missing credits before committing and tagging
- [ ] obtain explicit user approval before any commit-creating command, then commit release prep changes outside this tool
- [ ] tag the release outside this tool
- [ ] push the branch and tag outside this tool
- [ ] after tagging, re-run `npm run release:contributors -- --from v0.2.0 --to v0.2.1 "docs/github-release-v0.2.1.md"` as final verification before dispatching publish.yml
- [ ] create the GitHub release outside this tool

## Before the workflow

After the prep PR is merged, its merge commit on `main` is tagged, and the GitHub release has the whole of `docs/github-release-v0.2.1.md` as its text:

- [ ] Diego: once the release is tagged, add the trusted publishers of the five packages, and check on npmjs.com that each shows "Pending validation":

  ```bash
  for name in code-reviewer contrarian developer notify oracle; do
    npm trust github "pi-roam-$name" --file publish.yml --repository diegopetrucci/pi-roam-plugins --environment npm-release --allow-publish --yes || break
  done
  ```

- [ ] after the prep PR, merge nothing into `main` until the workflow has finished

## Authorized trusted OIDC release actions

- [ ] with an explicit user release request, run `scripts/publish-release.mjs v0.2.1 --dry-run` and review the exact tag, body, package, and tarball evidence
- [ ] dispatch the trusted `publish.yml` workflow only when the authenticated GitHub identity is permitted, from verified `main`, with the exact release tag in both `release_tag` and `confirmation` fields
- [ ] inspect the verified package plan and confirm the audited contributor evidence and exact public-body/package evidence before approval
- [ ] approve the protected `npm-release` environment deployment only with an eligible authenticated GitHub identity; required reviewers and the `main` deployment-branch restriction remain enforced and must never be bypassed or disabled; because the repository has a single maintainer, `npm-release` has `prevent_self_review` off, so record which identity dispatched and which approved, and note any self-approval explicitly in the release checklist
- [ ] if GitHub rejects the identity's dispatch or approval, escalate to an eligible human; never bypass or disable protection
- [ ] let the workflow publish through npm OIDC only; never run local `npm publish` or use legacy npm token/OTP credentials
- [ ] after verified workflow publication success, wait five minutes before post-publish registry/package-page or npm-install verification

<!-- prepare-release:packages [["pi-roam-code-reviewer","0.1.1"],["pi-roam-contrarian","0.1.1"],["pi-roam-developer","0.1.1"],["pi-roam-notify","0.1.1"],["pi-roam-oracle","0.1.1"],["pi-roam-plugins","0.2.1"]] -->
