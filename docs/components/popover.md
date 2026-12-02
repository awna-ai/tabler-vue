---
title: Popover
since: '@tabler/core 1.6.0'
---

# Popover

Import `TPopover` from `tabler-vue`. A press on its trigger opens a small panel beside it, in Tabler's `.popover`
markup with a header, a body and the arrow on the side that faces the trigger. A second press, Escape or a press
outside closes it.

```vue
<script setup lang="ts">
import { TButton, TPopover } from 'tabler-vue'
</script>

<template>
  <TPopover title="Shipping" content="Orders leave the warehouse within two working days.">
    <template #trigger>
      <TButton>Shipping details</TButton>
    </template>
  </TPopover>
</template>
```

## Props

| Prop           | Type                                     | Default     | Meaning                                                                                           |
| -------------- | ---------------------------------------- | ----------- | ------------------------------------------------------------------------------------------------- |
| `title`        | `string`                                 | `undefined` | The header (`h3.popover-header`), which also names the popover. With no title there is no header. |
| `content`      | `string`                                 | `undefined` | The body text, when the default slot is not used.                                                 |
| `label`        | `string`                                 | `undefined` | The default trigger button's text, and the popover's name when it has no title.                   |
| `placement`    | `'top' \| 'bottom' \| 'left' \| 'right'` | `'right'`   | The side it prefers, as in Bootstrap. It moves to another side when this one has no room.         |
| `v-model:open` | `boolean`                                | `false`     | Whether it is open. A change your app makes opens or closes it.                                   |

## Slots

| Slot      | Props       | Holds                                                                                                                  |
| --------- | ----------- | ---------------------------------------------------------------------------------------------------------------------- |
| `trigger` | `{ open }`  | One element, such as a `TButton` or a `<button>`, that opens and closes it. Without it, a `.btn` button shows `label`. |
| `title`   | none        | Header content in place of `title`.                                                                                    |
| `default` | `{ close }` | Body content in place of `content`. It may hold links and buttons; `close()` closes the popover.                       |

Attributes you put on `TPopover` (a `class`, a `data-*`) go to the trigger.

## Behaviour and accessibility

- The popover is a non-modal dialog (`role="dialog"`), named by its title, or by `label` when it has none. Give it one
  of the two. The trigger carries `aria-haspopup="dialog"`, `aria-expanded`, and `aria-controls` while it is open.
- Opening moves focus into the popover, also when your app opens it, or it mounts open: set `open` in answer to a
  user's action, never while they type elsewhere. Tab moves through its controls; a Tab past the last one closes it and moves on
  to the control after the trigger, and Shift+Tab from its start closes it back to the trigger.
- Escape closes it and returns focus to the trigger. Escape closes the newest overlay first: a menu or tooltip open
  inside the popover closes before it, and the popover closes before a dialog it sits in. A press
  outside closes it and leaves focus where the press puts it. When your app closes it while focus is inside, focus
  returns to the trigger.
- It portals into the nearest layer, so inside a `TModal` it stacks above it. Menus, tooltips and other overlays opened
  from its content portal into the popover itself.
- `left` and `right` are physical sides, also in a right-to-left page.
- The fade is Tabler's own (`.fade`); Tabler's CSS removes it under `prefers-reduced-motion`. Open on hover is not
  offered: use `TTooltip` for a description that follows the pointer.
