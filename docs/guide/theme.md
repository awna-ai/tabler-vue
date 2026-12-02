# Theme

since: @tabler/core 1.6.0

The theme controller sets Tabler's root attributes, follows the system colour preference in `auto` mode, and stores the selected theme. It exposes readonly Vue refs for the theme, the resolved `light` or `dark` mode, and storage errors. It does not render a component.

## Styles

Import Tabler's base stylesheet. The optional `primary`, `base`, `font` and `radius` settings also need the separate themes stylesheet. tabler-vue does not bundle either stylesheet.

```ts
import '@tabler/core/dist/css/tabler.min.css'
import '@tabler/core/dist/css/tabler-themes.min.css'
```

## Start before mounting

Call `start()` before mounting to apply the defaults synchronously and avoid a flash. Synchronous storage is applied before `start()` returns. If storage is asynchronous, await `start()` before mounting to paint the loaded theme on the first render. A change made during loading wins for each changed field.

This is a browser entry-point example.

```ts
import { createTheme } from 'tabler-vue'

const theme = createTheme({ defaults: { mode: 'auto', primary: 'blue' } })
await theme.start()
// Mount the Vue application here.

theme.update({ mode: 'dark', primary: 'red', radius: '0' })
theme.update({ primary: null })
```

`null` removes an optional setting and its attribute. `mode` cannot be unset. The controller writes `data-bs-theme` and the optional `data-bs-theme-primary`, `data-bs-theme-base`, `data-bs-theme-font` and `data-bs-theme-radius` attributes. It writes only changed attributes.

By default, it uses `document.documentElement`, `window.matchMedia('(prefers-color-scheme: dark)')`, and localStorage under `tabler-vue.theme`. Pass `root` or `media` to use another root or media query, and `storage: null` to disable loading and saving. If `matchMedia` is unavailable, `auto` resolves to `light` without a media listener.

`stop()` removes the media listener and stops writing or saving; it leaves the current attributes in place. An `update()` before `start()` or after `stop()` is kept and wins over the stored value at the next `start()`, which then saves it. `resolved` does not follow system preference changes before `start()` or after `stop()`. A restart keeps the current theme and applies the stored theme over it, with pending changes winning per field.

On the server, create one controller per request in the app factory, never at module scope, which would share it across requests. No browser storage, root or media query is accessed. Server updates change `theme` and `resolved` without recording pending changes. The server always renders `auto` as `light` with no stored theme, so a client with a dark preference or a stored theme changes the attributes after hydration. Render theme-dependent text only after mount, or accept the change.

## Supported values

These are the values every supported Tabler version accepts. Values that exist in only some supported versions are excluded.

| Setting   | Values                                                                                                              |
| --------- | ------------------------------------------------------------------------------------------------------------------- |
| `mode`    | `light`, `dark`, `auto`                                                                                             |
| `primary` | `blue`, `azure`, `indigo`, `purple`, `pink`, `red`, `orange`, `yellow`, `lime`, `green`, `teal`, `cyan`, `inverted` |
| `base`    | `slate`, `gray`, `zinc`, `neutral`, `stone`                                                                         |
| `font`    | `sans-serif`, `serif`, `monospace`, `comic`                                                                         |
| `radius`  | `0`, `0.5`, `1`, `1.5`, `2` (strings)                                                                               |

The corresponding readonly tuples are exported as `themeModes`, `themePrimaries`, `themeBases`, `themeFonts` and `themeRadii`, with derived `ThemeMode`, `ThemePrimary`, `ThemeBase`, `ThemeFont` and `ThemeRadius` types. `ResolvedThemeMode` is `light | dark`.

Saved values are checked against these lists. Invalid fields are ignored, and missing fields keep the current theme (the defaults on first start). Invalid updates are ignored. Storage failures appear in `error.value`; `start()` does not reject. If applying the loaded theme throws (a consumer watcher on `theme`, for example), `error.value` contains an `Error` with the message `Applying the loaded theme failed` and the thrown value as its `cause`, until a later successful save clears it; that can be the save `start()` issues for changes made during the load. An adapter's own `Error` is preserved; a non-`Error` failure is wrapped with `cause`. The error can carry the adapter's own data, so do not show it to users or send it to logs as it is. A successful load or the newest save in the current start/stop generation clears the error; older save settlements are ignored. Saves are neither queued nor retried. After a failed load, the next change saves the whole current theme over whatever is stored. Changes made before or during a failed load stay pending until the next change issues a save (even one that fails) or the next start merges them per field and saves once. To retry a failed load, call `stop()` then `start()`; calling `start()` while already started returns the settled promise.

## Custom storage

A `ThemeStorage` adapter can load and save through an asynchronous backend. The controller validates the loaded data and saves the full state after an update. This example runs in a browser entry point.

```ts
import { createTheme } from 'tabler-vue'
import type { ThemeState, ThemeStorage } from 'tabler-vue'

declare const backend: {
  readTheme(): Promise<ThemeState | null>
  writeTheme(state: ThemeState): Promise<void>
}

const storage: ThemeStorage = {
  load: () => backend.readTheme(),
  save: (state) => backend.writeTheme(state),
}

const theme = createTheme({ storage })
await theme.start()
```

For a different localStorage key, use `localStorageTheme('appearance')`. A second argument accepts a store with `getItem` and `setItem` methods. The default store is read lazily when loading or saving.

## Mirror attributes

Use `mirror` for markup that keys off `data-theme`. Each mirror receives the resolved mode, including changes in the system preference when mode is `auto`. A mirror overwrites whatever that attribute held on the root, so pick a name nothing else on the page uses. This example runs in a browser entry point.

```ts
import { createTheme } from 'tabler-vue'

const theme = createTheme({ mirror: ['data-theme'] })
await theme.start()
```

Mirror names must match `data-` followed by a lowercase letter and lowercase letters, digits or hyphens. Names starting with `data-bs-theme` are reserved. An invalid name throws a `TypeError` when the controller is created.

## Provide to descendants

In a browser entry point, pass the app to `provideTheme(theme, app)` before mounting to make the controller available to every component and to `app.runWithContext(() => useTheme())`. Awaiting `start()` applies asynchronous storage before the first render.

```ts
import { createApp } from 'vue'
import { createTheme, provideTheme } from 'tabler-vue'
import App from './App.vue'

const app = createApp(App)
const theme = createTheme()
await theme.start()
provideTheme(theme, app)
app.mount('#app')
```

To make a controller available to a component's descendants, call `provideTheme(theme)` synchronously in that component's setup. This scopes injection only: the controller themes its `root`, the document root by default. It does not scope the theme to the component subtree. Descendants call `useTheme()` to receive the same controller. The provider owns starting and stopping it. This component creates its controller per instance and starts it only after mounting in the browser.

```vue
<script setup lang="ts">
import { onMounted, onUnmounted } from 'vue'
import { createTheme, provideTheme } from 'tabler-vue'

const theme = provideTheme(createTheme())
onMounted(() => {
  void theme.start()
})
onUnmounted(() => theme.stop())
</script>
```

```vue
<script setup lang="ts">
import { useTheme } from 'tabler-vue'

const { theme, resolved, update } = useTheme()
</script>

<template>
  <button type="button" @click="update({ mode: 'dark' })">{{ theme.mode }} ({{ resolved }})</button>
</template>
```
