# Publish checklist — v0.1.0

## First release

npm has neither package yet, and `publish.yml` can't create one, so this release's first publish is by hand (README, "Publishing"). The steps are under "First publish by hand" below. `27d8178`, the initial commit, stands in for a previous release tag.

## Target package versions

- [ ] `pi-roam-scheduler@0.1.0`
- [ ] `pi-roam-plugins@0.1.0`

## Validation evidence

- [x] `prepare-release --write` selected both packages; a dry-run after it reports changelog action `keep` for both and 4 documents preserved.
- [x] Changelog placeholders replaced in both CHANGELOG.md files.
- [x] `npm run ci` passed: 108 tests, 0 failed.
- [x] The packed `pi-roam-scheduler` tarball passes the plugin's server tests (14).
- [x] Installed from this branch into a throwaway Pi on Pi Roam 1.10.0 and 1.11.0: `scheduler` 0.1.0 installed and loaded on both.
- [x] Contributor audit of `27d8178..HEAD` passed (no external contributors; `## Contributors` omitted).
- [x] No staged files.

Observed 2026-12-25 on Node 26.15.1.

## Agent-safe follow-up actions

- [ ] run `npm run release:contributors -- --from 27d8178 --to HEAD "docs/github-release-v0.1.0.md"` and fix any missing credits before committing and tagging
- [ ] obtain explicit user approval before any commit-creating command, then commit release prep changes outside this tool
- [ ] tag the release outside this tool
- [ ] push the branch and tag outside this tool
- [ ] after tagging, re-run `npm run release:contributors -- --from 27d8178 --to v0.1.0 "docs/github-release-v0.1.0.md"` as final verification before dispatching publish.yml
- [ ] create the GitHub release outside this tool

## First publish by hand

- [ ] with an explicit user release request, run `scripts/publish-release.mjs v0.1.0 --dry-run` and review the exact tag, body, package and tarball evidence
- [ ] Diego: from a clean checkout of tag `v0.1.0`, run `npm login`, then `npm publish --ignore-scripts --access public --workspace pi-roam-scheduler`, then `npm publish --ignore-scripts --access public`
- [ ] Diego: add `publish.yml` as the trusted publisher of both packages with `npm trust github` (README, "Publishing")
- [ ] re-run `scripts/publish-release.mjs v0.1.0 --dry-run`: both packages are skipped as already published, with matching hashes
- [ ] install `npm:pi-roam-plugins` in a Pi and make a schedule
- [ ] later releases go through `publish.yml` only

<!-- prepare-release:packages [["pi-roam-scheduler","0.1.0"],["pi-roam-plugins","0.1.0"]] -->
