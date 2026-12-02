# Contributor conventions

Components use the `T` prefix, such as `TButton`, `TCard` and `TModal`. Composables use names such as `useModal` and `useToast`.

The shared props `color`, `size` and `variant` mean the same thing everywhere. The shared `size` values are `'sm'`, `'md'` and `'lg'`.

Component APIs use `defineModel`, typed `defineSlots` and typed `defineEmits`, with no `any`. Public components are not generic. Add an `as` prop only where upstream markup is polymorphic.

Validation stays library-agnostic through the `invalid`, `valid`, `feedback` and `hint` props.

Each component ships with:

- Its Vue single-file component (SFC).
- A browser spec written red first.
- A docs page.
- A `since:` minimum `@tabler/core` version.

The following rules bind every library change:

- Never use Bootstrap or Tabler vanilla JavaScript for stateful behaviour. Do not use `data-bs-*` or `data-tblr-*` toggles, `window.bootstrap` or the UMD `tabler.min.js`. Overlays use Reka UI or floating-ui. Tabler widgets use `useTablerWidget`, which owns their lifecycle.
- Class names come from literal maps only. Never build a Tabler class with a template literal, because PurgeCSS strips it in consumers' production builds.
- Every emitted class must exist in `@tabler/core`'s CSS at the lowest supported version. The class-contract gate enforces this.
- Tabler CSS is a peer dependency and is never bundled. Gap CSS goes only in the opt-in `extras.css`, and every rule carries its reason.
- Write tests first in a real browser, in both light and dark themes. SSR-render every export.
- Every library change carries a changeset. Public API changes appear in `api-report.json`.

Run `pnpm api:report` after changing the public API. Exports whose type names a Vue component type (a component re-bound outside its `.vue` file, placed in an object, or taken with `typeof`), enums, classes, namespace re-exports and lazy `import()` loaders fail the report. Interface call and index signatures, generic constraints, local namespaces, class expressions, and a value made type-only through `export type *`, `import type` or a re-export chain are not recorded. The report records each component’s props, events, slots and exposed members, and the shape of every other export: expanded type aliases, interface members and value signatures. A non-exported type inside an exported one prints by name only; generic components’ type parameters are not recorded. Commit the regenerated `packages/tabler-vue/api-report.json` with a changeset that releases `tabler-vue`. The `pnpm api:check` command (part of `pnpm ci:local`) fails on a stale report or a changed report without such a changeset added on the branch; modifying an existing changeset does not count. Set `TABLER_VUE_API_BASE` to override the default comparison ref, `origin/main`; strict mode ignores this override.

The class contract checks every token map and every rendered class against the minimum and latest Tabler stylesheets.

After the build, relative `.vue` declaration imports are rewritten to `.vue.js` so TypeScript resolves the emitted `.vue.d.ts` files alongside matching JavaScript modules.

## Live examples

Live examples have one source in `docs/examples/<page>.vue`. Each component page places a
`<Demo name="<page>" />` frame before a `<<< @/examples/<page>.vue` code snippet import.
Use `wide` for desktop layouts and `phone` to include a phone viewport.

`pnpm docs:dev` builds the demos once at startup. Restart it after changing an example.
