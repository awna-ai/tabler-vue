---
title: Configuration
since: '@tabler/core 1.6.0'
---

# Configuration

`provideTablerVue`, `useTablerVue` and `TConfigProvider` share built-in interface strings and text direction. The full list of English string defaults lives in `TablerLocale` and `defaultLocale`; direction defaults to `dir: 'ltr'`. Locale templates use `{name}` tokens, filled by the component as text. These strings supply interface labels and summaries; they do not translate your application content.

`TAsyncState` uses `loading: 'Loading'`, `retry: 'Retry'`, `loadFailed: 'Something went wrong.'` and the existing `noResults: 'No results'`. Override these keys through the same provider.

## Override strings

Pass only the keys you want to change. Missing keys keep their inherited values, or the English defaults when there is no ancestor configuration.

```vue
<script setup>
import { TConfigProvider } from 'tabler-vue'
</script>

<template>
  <TConfigProvider :locale="{ close: 'Fermer' }">
    <RouterView />
  </TConfigProvider>
</template>
```

Here `cancel` stays `'Cancel'`. Locale values must be strings. Other values fall back to the inherited string, and unknown keys are ignored.

## Nest configuration

Each provider merges over its nearest ancestor. An inner provider can replace one string while keeping the other strings and direction.

```vue
<template>
  <TConfigProvider :locale="{ close: 'Fermer' }" dir="rtl">
    <TConfigProvider :locale="{ cancel: 'Annuler' }">
      <RouterView />
    </TConfigProvider>
  </TConfigProvider>
</template>
```

The inner view receives `'Fermer'`, `'Annuler'` and `'rtl'`. Changes to provider props stay reactive.

## Use the composables

Call `provideTablerVue` in component setup to configure descendants, or pass a Vue app as its second argument to configure the whole app. Options accept plain values, refs or getters. `useTablerVue()` returns computed refs for `locale` and `dir`.

```ts
import { ref } from 'vue'
import { provideTablerVue, useTablerVue } from 'tabler-vue'

// In an ancestor's setup:
const locale = ref({ close: 'Fermer' })
provideTablerVue({ locale, dir: 'rtl' })

// In a descendant's setup:
const config = useTablerVue()
console.log(config.locale.value.close)
console.log(config.dir.value)
```

For app-level configuration, call `provideTablerVue({ locale: { close: 'Fermer' } }, app)` before mounting the app. App-level options merge over the defaults. `useTablerVue()` also works inside `app.runWithContext()`. Without a provider it returns the defaults; outside an injection context it throws.

## Direction and Reka

`dir` accepts `'ltr'` or `'rtl'`. Other values fall back to the inherited direction.

`provideTablerVue` configures this library's context. Use `TConfigProvider` when direction must also reach Reka primitives: Reka exposes its configuration through a rendered `ConfigProvider`, so the function alone cannot provide that context. `TConfigProvider` wraps Reka's provider and passes the resolved direction to it. Reka already uses Vue's native ID generator for SSR, so no custom ID generator is needed.

`TConfigProvider` keeps an outer Reka `ConfigProvider`'s nonce, teleport target, scroll lock setting and id generator.

The provider adds no DOM element and does not set a DOM `dir` attribute. For RTL layout, set `dir="rtl"` on `<html>` and load Tabler's RTL stylesheet, such as `@tabler/core/dist/css/tabler.rtl.min.css`. Provider direction controls component behaviour; the document attribute and stylesheet control CSS layout.
