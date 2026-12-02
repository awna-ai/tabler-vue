---
title: Switch icon
since: '@tabler/core 1.6.0'
---

# Switch icon

Import `TSwitchIcon` from `tabler-vue`. It is Tabler's switch icon (`switch-icon`): a button that swaps between two
icons, such as a like or a star, through Tabler's own widget. Its `v-model` is whether it is on. It is one of the
[Tabler widgets](../guide/widgets.md).

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { IconHeart, IconHeartFilled } from '@tabler/icons-vue'
import { TSwitchIcon } from 'tabler-vue'

const liked = ref(false)
</script>

<template>
  <TSwitchIcon v-model="liked" label="Like" variant="scale">
    <template #off><IconHeart class="icon text-secondary" /></template>
    <template #on><IconHeartFilled class="icon text-red" /></template>
  </TSwitchIcon>
</template>
```

## Props

| Prop       | Type                | Default | Meaning                                                                            |
| ---------- | ------------------- | ------- | ---------------------------------------------------------------------------------- |
| `v-model`  | `boolean`           | `false` | Whether it is on: the `on` icon shows, and the button is pressed (`aria-pressed`). |
| `label`    | `string`            | —       | The button's accessible name. Required: the icons carry no text.                   |
| `variant`  | `SwitchIconVariant` | —       | How the icons swap: `fade`, `flip`, `scale`, or `slide-` and a direction.          |
| `disabled` | `boolean`           | `false` | Disables the button.                                                               |

`SwitchIconVariant` is `'fade' | 'flip' | 'scale' | 'slide-up' | 'slide-down' | 'slide-left' | 'slide-right' |
'slide-start' | 'slide-end'`. Without one, Tabler's default swap applies. Other attributes go on the `<button>`.

## Slots

| Slot  | Content                         |
| ----- | ------------------------------- |
| `off` | The icon shown while it is off. |
| `on`  | The icon shown while it is on.  |

## Events

| Event               | Payload                  | When                                                         |
| ------------------- | ------------------------ | ------------------------------------------------------------ |
| `update:modelValue` | `boolean`                | After a press has switched it.                               |
| `toggle`            | `TSwitchIconToggleEvent` | Before a press switches it: cancel it, or hold it.           |
| `load-error`        | `unknown`                | The widget failed to start ([widgets](../guide/widgets.md)). |

`TSwitchIconToggleEvent` carries Tabler's own event: `active` is the state the press asks for, `preventDefault()` cancels
the switch, and `wait(promise)` holds it. While the promise is pending Tabler shows its spinner on the button
(`switch-icon-loading`, `aria-busy`) and ignores presses, even if the component re-renders meanwhile; the switch
happens only if the promise resolves. Call `preventDefault()` or `wait()` straight away in the listener: Tabler reads
them once the event has reached every listener, so a call after an `await` does nothing. Only the last `wait()` counts,
and a cancel wins over any `wait()`. The component follows Tabler here for its own `toggle` listeners and for native
`toggle.bs.switch-icon` listeners on the button or an ancestor in the bubble phase; an ancestor's capture-phase
listener runs before the component can see its `wait()` (its cancel is seen), and so does a jQuery handler on a page
that has jQuery.

```vue
<TSwitchIcon v-model="starred" label="Star" @toggle="(event) => event.wait(save(event.active))">
```

## Behaviour and accessibility

- It is a native `<button type="button">`, so Enter and Space press it, and `aria-pressed` tells a screen reader
  whether it is on. Give it a `label` that names what it switches, such as "Like", not its state.
- Once its widget has loaded, a press does not reach a clickable row or card around it: Tabler stops it there, so
  click listeners further up (an outside-click handler, analytics) do not see it either. Before the widget loads, or
  after `load-error`, a press does reach them.
- It shows its model: a parent that rejects a switch in its update handler sees the button go back.
- Mark the icons decorative: `@tabler/icons-vue` renders them as SVGs with no name, so the button's `label` is its
  only name.
