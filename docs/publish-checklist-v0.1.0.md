# Publish checklist — v0.1.0

## First release

npm has neither package yet, and `publish.yml` can't create one, so this release's first publish is by hand (README, "Publishing"). The steps are under "First publish by hand" below. `27d8178`, the initial commit, stands in for a previous release tag.

## Target package versions

- [ ] `pi-roam-scheduler@0.1.0`
- [ ] `pi-roam-plugins@0.1.0`

## Validation evidence

- [ ] record completed checks here
- [ ] replace changelog placeholders in each package CHANGELOG.md
- [ ] confirm no staged files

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
