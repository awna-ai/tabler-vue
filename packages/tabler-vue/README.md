# tabler-vue

tabler-vue is an unofficial Vue 3 component library for Tabler. It is not affiliated with the Tabler team.

## Install

```sh
pnpm add tabler-vue @tabler/core vue
# Or with npm:
npm install tabler-vue @tabler/core vue
```

The library needs `vue` 3.5.22 or a later 3.x and `@tabler/core` from 1.6.0 up to, but not including, 2. Import Tabler's stylesheet yourself. `imask`, `sortablejs` and `vanilla-calendar-pro` are optional peers, needed only by the components that use them.

## Use

```vue
<script setup>
import { TButton } from 'tabler-vue'
import '@tabler/core/dist/css/tabler.min.css'
</script>

<template>
  <TButton>Save</TButton>
</template>
```

See the [repository](https://github.com/awna-ai/tabler-vue) and [changelog](https://github.com/awna-ai/tabler-vue/blob/main/packages/tabler-vue/CHANGELOG.md).

## License

MIT.
