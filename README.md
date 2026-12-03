# tabler-vue

tabler-vue is an unofficial Vue 3 component library for Tabler. It is not affiliated with the Tabler team. Its first release, `0.1.0`, is the git tag `v0.1.0`; it is not on npm yet. See [the changelog](packages/tabler-vue/CHANGELOG.md).

## Install

Install the release with pnpm, pinned to the commit the tag `v0.1.0` points at (`41a17ee9396a343edf9ca4cf247a47f387edc4c3`):

```sh
pnpm add 'github:awna-ai/tabler-vue#41a17ee9396a343edf9ca4cf247a47f387edc4c3&path:/packages/tabler-vue'
```

A release tag is never moved, so `#v0.1.0&path:/packages/tabler-vue` installs the same commit. To check the commit yourself, `git ls-remote https://github.com/awna-ai/tabler-vue 'v0.1.0^{}'` prints it (the tag is annotated, so the bare name prints the tag object instead).

pnpm builds a package installed from git on your machine, and stops until you allow that build. Allow it in your project's `pnpm-workspace.yaml`:

```yaml
allowBuilds:
  'tabler-vue@https://codeload.github.com/awna-ai/tabler-vue/tar.gz/41a17ee9396a343edf9ca4cf247a47f387edc4c3#path:/packages/tabler-vue': true
```

The library needs `vue` 3.5 or a later 3.x and `@tabler/core` from 1.6.0 up to, but not including, 2. Import Tabler's stylesheet yourself. `imask`, `sortablejs` and `vanilla-calendar-pro` are optional peers, needed only by the components that use them.

## Development

Run `pnpm install` to install dependencies, `pnpm ci:local` to run the development checks, and `bash scripts/ci-local.sh` to run the local land gate.

Run `pnpm docs:dev` to serve the docs site.

Run `pnpm docs:build` to build the docs site; the gate builds it too.

The site deploys to GitHub Pages from `main`, and `TABLER_VUE_DOCS_BASE` sets its base path.

The workflow files under `.github/` run the same checks as the local gate, except the private term list, which is not available on GitHub. Every Action is pinned by a full commit SHA, which `pnpm lint:workflows` checks.

Run `pnpm build` to build the library to `packages/tabler-vue/dist/`.

The package hygiene checks (publint, attw, size-limit and knip) run in `pnpm ci:local` after the build.

Run `pnpm api:report` to regenerate the public API report after changing component APIs.

Every change to the library carries a changeset: run `pnpm changeset` and commit the file it writes. The strict land gate fails a change to a package that has none.

Add one size-limit entry per public component, with its limit set at about 120% of its measured size when it lands.

## License

MIT. See [LICENSE](LICENSE).
