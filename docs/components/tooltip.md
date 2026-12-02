---
title: Tooltip
since: '@tabler/core 1.6.0'
---

# Tooltip

Import `TTooltip` from `tabler-vue`. It shows a short description beside a control while the pointer rests on it or it
has keyboard focus, in Tabler's `.tooltip` markup with the arrow on the side that faces the control. Put the control in
the `trigger` slot and the description in `text`.

```vue
<script setup lang="ts">
import { TButton, TTooltip } from 'tabler-vue'
</script>

<template>
  <TTooltip text="Saves the draft without publishing it">
    <template #trigger>
      <TButton>Save</TButton>
    </template>
  </TTooltip>
</template>
```

## Props

| Prop           | Type                                     | Default     | Meaning                                                                                       |
| -------------- | ---------------------------------------- | ----------- | --------------------------------------------------------------------------------------------- |
| `text`         | `string`                                 | `undefined` | The description. With no `text` and no default slot, the tooltip never shows.                 |
| `placement`    | `'top' \| 'bottom' \| 'left' \| 'right'` | `'top'`     | The side it prefers. It moves to another side when this one has no room.                      |
| `v-model:open` | `boolean`                                | `false`     | Whether it shows. Hover, focus and Escape update it; a value your app sets shows or hides it. |

## Slots

| Slot      | Props | Holds                                                                                                |
| --------- | ----- | ---------------------------------------------------------------------------------------------------- |
| `trigger` | none  | One focusable element, such as a `TButton`, a `<button>` or a link, that the tooltip describes.      |
| `default` | none  | Content in place of `text`, such as a word in `<strong>`. Keep it text: a tooltip takes no controls. |

Attributes you put on `TTooltip` (a `class`, a `data-*`) go to the trigger.

## Behaviour and accessibility

- The trigger gets `aria-describedby` pointing at the tooltip (`role="tooltip"`) while it shows, so a screen reader
  reads the description after the control's name. A description the control already has stays: the tooltip's id
  joins its list. Give the control its own name: the tooltip is not one.
- Hovering shows it at once. Keyboard focus shows it too; a mouse press that focuses the control does not, so it
  closes when the pointer leaves.
- The pointer can move from the control onto the tooltip without it closing, and Escape closes it without moving the
  pointer or focus (WCAG 1.4.13). Escape closes only the tooltip when it sits in a dialog; a second Escape closes the
  dialog.
- It portals into the nearest layer, so inside a `TModal` or a `TPopover` it stacks above it.
- A disabled `<button>` gets no pointer or focus events, so wrap it in a `<span tabindex="0">` and put the span in the
  `trigger` slot, as Bootstrap advises.
- `left` and `right` are physical sides, also in a right-to-left page.
- The fade is Tabler's own (`.fade`); Tabler's CSS removes it under `prefers-reduced-motion`.
