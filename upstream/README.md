# Upstream surfaces

The versioned `surface-<version>.json` files record upstream component frontmatter and concrete class names, one
entry per component page in upstream's `docs/content/ui/components/` at that release tag. The section's `index` page is
left out; a page with no `classnames` (a JavaScript-only widget) is kept with no entries, so it stays visible.

Regenerate the minimum supported version from its installed package:

```sh
node scripts/upstream-surface.ts 1.6.0 --tabler-core node_modules/tabler-core-min
```

For a version that is not installed, unpack its package into a scratch directory first:

```sh
mkdir -p /tmp/tabler-core && (cd /tmp/tabler-core && npm pack @tabler/core@1.6.1 && tar xzf tabler-core-1.6.1.tgz)
node scripts/upstream-surface.ts 1.6.1 --tabler-core /tmp/tabler-core/package
```

`{color}` expands to every palette name from `site.json`'s `themeColors`, `colors`, `socialColors` and `colorsExtra`
whose class the version's compiled `tabler.css` or `tabler-vendors.css` defines. Upstream's own wording, including
“any base color”, stays in `desc`. Every other placeholder (`{size}`, `{breakpoint}`, `{preset}`, …) stays a template:
its values live in upstream's SCSS or prose, in no data file. Templates are listed under each component's
`templates`, apart from its concrete `classes`. An entry that lists several classes separated by spaces expands to
those classes.

Compare two surfaces with the diff, which prints Markdown a pull request comment can carry:

```sh
pnpm upstream:diff upstream/surface-1.6.0.json upstream/surface-1.6.1.json
```

It lists the components and classes added, removed or renamed. A component counts as renamed when its title is
unchanged, or when the classes the two pages share make up at least half of the classes found on one page or the
other (their union). A class counts as renamed when its entry keeps the same group and description; a renamed
`{color}` template still lists the palette classes it gains or loses. A blank title or description is never a reason
to pair.

The fetch is never part of the local gate, which runs only offline specs. It runs by hand, and in CI on a bump pull request (below). Set `TABLER_VUE_GITHUB_TOKEN` to a read-only token to authenticate the one contents API listing; CI passes its own job token.

## Bump pull requests

Dependabot opens the `@tabler/core` bump pull requests: Tabler's patch releases come grouped once a week, and a minor
release comes on its own. CI then does two things:

- The `check (latest)` job runs the whole gate on the pull request's lockfile, so the class contract runs on the new
  version. The `check (min)` job runs the browser and SSR tests against 1.6.0's stylesheets (`pnpm test:min`, which
  aliases `@tabler/core/dist/` to the installed `tabler-core-min` package). The widget source stays the one the build
  bundles, as it does for a consumer on 1.6.0. The local gate does not run the `min` leg.
- When the pull request changes the library's resolved `@tabler/core`, the `upstream-diff` job generates the new
  version's surface and diffs it against the newest committed surface at or below the base branch's version. The
  `upstream-comment` job posts that diff as one comment, and edits the same comment on later pushes.

The diff job runs the pull request's code with a read-only token. Only the comment job can write, and it runs nothing
from the pull request: it reads the diff as the comment body. The diff is capped below GitHub's comment limit; when it
is cut, run it locally:

```sh
node scripts/upstream-bump.ts versions <base-lockfile> pnpm-lock.yaml
node scripts/upstream-surface.ts <new version> --tabler-core packages/tabler-vue/node_modules/@tabler/core --out /tmp/surface-new.json
node scripts/upstream-bump.ts comment <base version> /tmp/surface-new.json
```

Adopting the bump commits `surface-<new version>.json` and regenerates `COVERAGE.md`, so the next diff starts there.

## Coverage

`COVERAGE.md`, at the repository root, lists every component page of the newest surface file here and the tabler-vue
components that wrap it. Pages nothing wraps yet stay in its table and get their own list. Regenerate it after adding a
component, changing the map or committing a newer surface:

```sh
pnpm upstream:coverage
```

`pnpm upstream:coverage:check`, part of `pnpm ci:local`, fails when the committed file differs from what the script
would write. It reads only committed files: the newest `surface-X.Y.Z.json`, the components in
`packages/tabler-vue/api-report.json` and `coverage-map.json`.

`coverage-map.json` is kept by hand. It holds one entry for each component in the API report, no more and no fewer. A
component is listed under every upstream page whose markup it renders for its main purpose, directly or through the
library components it composes: `TConfirm` renders a modal, so it is listed under `modal`. A component that renders no
upstream component page's markup takes an empty `pages` list and a one-line `why`. A page the newest surface does not
have fails the check, so a surface that renames or drops a page changes the map in the same change.
