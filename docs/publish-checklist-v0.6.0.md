# Publish checklist — v0.6.0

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

- [ ] record completed checks here
- [ ] replace changelog placeholders in each package CHANGELOG.md
- [ ] confirm no staged files

## Agent-safe follow-up actions

- [ ] run `npm run release:contributors -- --from v0.5.0 --to HEAD "docs/github-release-v0.6.0.md"` and fix any missing credits before committing and tagging
- [ ] obtain explicit user approval before any commit-creating command, then commit release prep changes outside this tool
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
- [ ] let the workflow publish through npm OIDC only; never run local `npm publish` or use legacy npm token/OTP credentials
- [ ] after verified workflow publication success, wait five minutes before post-publish registry/package-page or npm-install verification

<!-- prepare-release:packages [["pi-roam-code-reviewer","0.1.4"],["pi-roam-context-cap","0.1.0"],["pi-roam-contrarian","0.1.4"],["pi-roam-developer","0.1.4"],["pi-roam-notify","0.3.1"],["pi-roam-oracle","0.1.4"],["pi-roam-quote-reply","0.1.1"],["pi-roam-scheduler","0.1.4"],["pi-roam-plugins","0.6.0"]] -->
