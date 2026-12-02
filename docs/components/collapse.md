---
title: Collapse
since: '@tabler/core 1.6.0'
---

# Collapse

Import `TCollapse` from `tabler-vue`. It shows and hides its content with Bootstrap's collapse: the panel's height moves
under `.collapsing` and rests as `.collapse` (hidden) or `.collapse.show`. Put the control that opens it in the
`trigger` slot, and the content in the default slot.

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { TButton, TCollapse } from 'tabler-vue'

const open = ref(false)
</script>

<template>
  <TCollapse v-model="open">
    <template #trigger="{ open }">
      <TButton>{{ open ? 'Hide details' : 'Show details' }}</TButton>
    </template>
    <div class="card card-body">The shipment leaves the warehouse within two working days.</div>
  </TCollapse>
</template>
```

## Props

| Prop       | Type      | Default | Meaning                                                                |
| ---------- | --------- | ------- | ---------------------------------------------------------------------- |
| `v-model`  | `boolean` | `false` | Whether the panel is open. A change your app makes opens or closes it. |
| `disabled` | `boolean` | `false` | Disables the trigger, so a press does nothing.                         |

## Slots

| Slot      | Props      | Holds                                                                                           |
| --------- | ---------- | ----------------------------------------------------------------------------------------------- |
| `trigger` | `{ open }` | One element, such as a `TButton` or a `<button>`, that opens and closes the panel when pressed. |
| `default` | `{ open }` | The panel's content.                                                                            |

## Behaviour and accessibility

- The trigger slot's element receives the press handler, `aria-expanded` and `aria-controls` (the panel's id) through
  Reka UI's Collapsible, so it must be a single element that passes attributes on, as `TButton` does. Use a button: a
  `<button>` opens and closes on Enter and Space.
- Without a `trigger` slot, `v-model` alone opens and closes the panel; your own control should then carry
  `aria-expanded` and `aria-controls`.
- The content stays in the page while closed, hidden, as Bootstrap's does.
- The height transition is Tabler's own (0.35 s); Tabler's CSS removes it under `prefers-reduced-motion`, and the panel
  then opens and closes at once. A change while the panel moves turns it back from where it is.
- Horizontal collapse (`.collapse-horizontal`) is not offered.
