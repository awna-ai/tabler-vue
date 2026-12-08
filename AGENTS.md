# tabler-vue — AI agent guide

This is the entry point for AI coding agents working on this repo. Read this first, then
[`.ai/PROJECT.md`](.ai/PROJECT.md), [`.ai/DECISIONS.md`](.ai/DECISIONS.md) and
[`.ai/SECURITY.md`](.ai/SECURITY.md).

> **Layering.** This file and the `.ai/` files are the repo-local layer. The maintainer's program plan
> (decisions D1–D10, phases P0–P7 and P1.5's slices), the briefs and the handoffs are kept outside this
> public repo; a reference here to a plan row such as "P1.5e" or "D5" points there.

## What this repo is

**tabler-vue** is an unofficial Vue 3 component library for [Tabler](https://tabler.io)
(`@tabler/core`). It is not affiliated with the Tabler team. It renders Tabler's markup and classes
from typed Vue components, with behaviour built Vue-natively. It tracks upstream releases: each new
`@tabler/core` is detected, diffed and adopted.

## Status

The library is under way: the theme controller was its first code, and components follow, the gaps
that consuming apps share first (plan phase P1.5). The first release was the git tag `v0.1.0`
(`0.1.0`); from `0.2.0` on, releases are on npm, published by `.github/workflows/release.yml` when a `v*`
tag is pushed.

A release publishes only a commit at or behind `refs/green/main`, recorded by a scheduled full check of `main` that runs outside this repository's workflows, and never while `refs/green/frozen` exists.

## Rules that bind every change

- **Never use Bootstrap/Tabler vanilla JS for stateful behaviour.** No `data-bs-*`/`data-tblr-*`
  toggles, no `window.bootstrap`, no UMD `tabler.min.js`. Overlays use Reka UI or floating-ui (D5).
  Tabler's own widgets are wrapped through `useTablerWidget`, which owns their lifecycle.
- **Class names come from literal maps only.** Never build a Tabler class with a template literal
  (`btn-${color}`), because PurgeCSS strips it in consumers' production builds. A lint rule enforces
  this.
- **Every class the library emits must exist in `@tabler/core`'s CSS** at the lowest supported
  version. The class-contract gate enforces this.
- **Tabler CSS is a peer, never bundled.** Gap CSS goes only in the opt-in `extras.css`, and each rule
  carries its reason.
- **Test-first, in a real browser,** in both light and dark themes. SSR-render every export.
- **Every PR carries a changeset**, except a lockfile and `devDependencies`-only bump that leaves
  `@tabler/core` and its lockfile entries alone; `scripts/check-changesets.sh` enforces the exception.
  Dependabot pull requests are squash-merged on GitHub after the strict local gate passes on their
  head and CI is green, never auto-merged (see `.ai/DECISIONS.md`, 2026-12-03).
  Public API changes show up in `api-report.json`.
- **This repo is public.** Never commit commercial Tabler assets (avatars, emails,
  illustrations from the paid bundle), tracker configs (`.standup.json`), Trello member ids, credential
  paths, or private project names. Links to the private board and its cards are fine.

## Gotchas already known

- `@tabler/core` **vendors Bootstrap 5.3.8**: there is no `bootstrap` package to import.
- Tabler's Datepicker does nothing unless `window.VanillaCalendarPro` is set (ADR-002 in P1).
- Reka's exit animations key off `animationend`, but Tabler's overlay states are CSS *transitions*.
  Use Vue `<Transition>` with Bootstrap's classes instead (D3).
- Tabler's z-index scale puts a body-portalled dropdown *behind* an open modal. Portal into the
  nearest layer.
- Some maintainer shells alias `ls` and `diff`, so use `/bin/ls` and `/usr/bin/diff` in scripts.
