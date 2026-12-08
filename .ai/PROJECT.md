# Project: tabler-vue

An unofficial Vue 3 component library for Tabler UI. Read [`AGENTS.md`](../AGENTS.md) first.
This file captures what you can't derive from the code: where things live and how work flows.
Repo-local decisions live in [`DECISIONS.md`](DECISIONS.md); the security boundaries in
[`SECURITY.md`](SECURITY.md).

## Status

The repository is public under the MIT license. Components land gaps first (plan phase P1.5), and the
first release was the git tag `v0.1.0`, installed with pnpm from git (D8). From `0.2.0` on, a consumer
installs from npm (`npm install tabler-vue`): `.github/workflows/release.yml` publishes a pushed `v*` tag with
npm provenance.

A release publishes only a commit at or behind `refs/green/main`, recorded by a scheduled full check of `main` that runs outside this repository's workflows, and never while `refs/green/frozen` exists.

## Where things live

- **Repo:** GitHub `awna-ai/tabler-vue`.
- **Program plan, briefs and handoffs:** kept by the maintainer outside this repo. Plan rows (P0–P7, P1.5a–h,
  D1–D10) cited in commits and in `DECISIONS.md` refer to it.
- **Tracker:** a private Trello board with one card per phase or slice; each card's `Blocked by:` line sets the
  order. Its configuration never enters this repo.
- **Reference markup:** upstream `tabler/tabler` (MIT, default branch `dev`): docs `.mdx` frontmatter
  for class surfaces, `core/js/src` for widget classes. Tabler's commercially licensed files (emails,
  illustrations, avatars) are for looking only and never enter this repo.

## How work flows

- Work is test-first, in a real browser, in light and dark themes (see `AGENTS.md`).
- The land gate is `scripts/ci-local.sh`. Maintainers run it in strict mode with a private term list
  (`TABLER_VUE_STRICT=1 TABLER_VUE_TERMS_FILE=<list> bash scripts/ci-local.sh`); outside contributors run it
  without, which skips the term check and gitleaks when they are missing.
- The strict changeset step accepts a release commit that deletes consumed changesets, changes only package versions and changelogs, checks file modes, keeps `package.json` key order, and has no earlier package changes in the range; CI's pull-request step uses the same script (`scripts/check-changesets.sh`). In a pull request that script reads the pull request's whole net diff, so a release passes CI only as a pull request that holds the release commit alone.
- Every library change carries a changeset (`pnpm changeset`), except a lockfile and workspace-manifest `devDependencies`-only bump that leaves `@tabler/core` and its lockfile entries alone (enforced by `scripts/check-changesets.sh`).
