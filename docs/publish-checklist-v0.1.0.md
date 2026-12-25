# Publish checklist — v0.1.0

## First release

npm has neither package yet, and `publish.yml` can't create one, so this release's first publish is by hand (README, "Publishing"). The steps are under "First publish by hand" below. `27d8178`, the initial commit, stands in for a previous release tag.

**Published on 2026-12-25**, by hand. Both packages are verified on npm; see "Publication record" below.

## Target package versions

- [x] `pi-roam-scheduler@0.1.0`
- [x] `pi-roam-plugins@0.1.0`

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

- [x] run `npm run release:contributors -- --from 27d8178 --to HEAD "docs/github-release-v0.1.0.md"` and fix any missing credits before committing and tagging
- [x] obtain explicit user approval before any commit-creating command, then commit release prep changes outside this tool
- [x] tag the release outside this tool
- [x] push the branch and tag outside this tool
- [x] after tagging, re-run `npm run release:contributors -- --from 27d8178 --to v0.1.0 "docs/github-release-v0.1.0.md"` as final verification before dispatching publish.yml
- [x] create the GitHub release outside this tool

## First publish by hand

- [x] with an explicit user release request, run `scripts/publish-release.mjs v0.1.0 --dry-run` and review the exact tag, body, package and tarball evidence
- [x] Diego: from a clean checkout of tag `v0.1.0`, run `npm login`, then `npm publish --ignore-scripts --access public --workspace pi-roam-scheduler`, then `npm publish --ignore-scripts --access public`
- [x] Diego: add `publish.yml` as the trusted publisher of both packages with `npm trust github` (README, "Publishing")
- [x] re-run `scripts/publish-release.mjs v0.1.0 --dry-run`: both packages are skipped as already published, with matching hashes
- [ ] install `npm:pi-roam-plugins` in a Pi and make a schedule. **Not done from npm:** the Pi Roam 1.10.0 Mac app has no npm, so it refuses `npm:` sources ([earendil-works/pi#13504](https://github.com/earendil-works/pi/issues/13504)). Installed from the `v0.1.0` git tag instead; see the publication record
- [ ] later releases go through `publish.yml` only

## Publication record

- **Preparation and tag:** prep PR [#2](https://github.com/diegopetrucci/pi-roam-plugins/pull/2) merged as `9ea3faf`, with a tree identical to the PR head. CI and CodeQL passed on the merge commit. Annotated tag `v0.1.0` points to it.
- **GitHub release:** [v0.1.0](https://github.com/diegopetrucci/pi-roam-plugins/releases/tag/v0.1.0), "Scheduled prompts for Pi Roam", published at 11:09:29 UTC from `docs/github-release-v0.1.0.md`.
- **npm:** the maintainer published both packages from a clean clone of the tag. They have no provenance, as expected for a manual first publish.
  - `pi-roam-scheduler@0.1.0`: 11:14:47 UTC, shasum `92683b2c09ddda75a5edda9781fc1e00ef75c007`.
  - `pi-roam-plugins@0.1.0`: 11:15:14 UTC, shasum `d7909e4eb023b0081e4eb2c0725ece845a1edd4d`.
  - Each package first showed only a `0.0.0-stage` version, for 75 and 96 seconds. No action was needed.
- **Verification:** `scripts/publish-release.mjs v0.1.0 --dry-run` skips both packages as already published, with matching hashes. `latest` is 0.1.0 for both. `npm install pi-roam-plugins@0.1.0` works and contains the scheduler.
- **Trusted publishers:** `npm trust list` shows `publish.yml`, `diegopetrucci/pi-roam-plugins` and environment `npm-release` for both. It can't show whether they are Active; check on npmjs.com before the next release.
- **Live test:** installed from `git:github.com/diegopetrucci/pi-roam-plugins@v0.1.0` in the Pi Roam 1.10.0 Mac app, without a restart. A schedule made with the agent tool for 12:18 Europe/Rome ran at 12:18:00, and its prompt reached the session's agent. The test schedule was then deleted.

<!-- prepare-release:packages [["pi-roam-scheduler","0.1.0"],["pi-roam-plugins","0.1.0"]] -->
