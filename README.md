# tabler-vue

tabler-vue is an unofficial Vue 3 component library for Tabler. It is not affiliated with the Tabler team. It is under development, with no release yet.

## Development

Run `pnpm install` to install dependencies, `pnpm ci:local` to run the development checks, and `bash scripts/ci-local.sh` to run the local land gate.

Run `pnpm docs:dev` to serve the docs site.

Run `pnpm docs:build` to build the docs site; the gate builds it too.

The workflow files under `.github/` run the same checks as the local gate, except the private term list, which is not available on GitHub. Every Action is pinned by a full commit SHA, which `pnpm lint:workflows` checks.

Run `pnpm build` to build the library to `packages/tabler-vue/dist/`.

The package hygiene checks (publint, attw, size-limit and knip) run in `pnpm ci:local` after the build.

Run `pnpm api:report` to regenerate the public API report after changing component APIs.

Every change to the library carries a changeset: run `pnpm changeset` and commit the file it writes. The strict land gate fails a change to a package that has none.

Add one size-limit entry per public component, with its limit set at about 120% of its measured size when it lands.

## License

MIT. See [LICENSE](LICENSE).
