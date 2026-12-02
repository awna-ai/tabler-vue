---
title: Alert
since: '@tabler/core 1.6.0'
---

# Alert

Import `TAlert` from `tabler-vue`.

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { TAlert } from 'tabler-vue'

const open = ref(true)
</script>

<template>
  <TAlert v-model:open="open" color="danger" title="Upload failed" dismissible> Try again. </TAlert>
</template>
```

## Props

| Prop          | Type           | Default | Meaning                                                  |
| ------------- | -------------- | ------- | -------------------------------------------------------- |
| `color`       | `TablerColor`  | —       | Tinted alert colour; invalid values add no colour class. |
| `important`   | `boolean`      | `false` | Solid variant background with white text.                |
| `title`       | `string`       | —       | Trimmed heading text; blank text adds no heading.        |
| `level`       | `HeadingLevel` | `4`     | Heading level from 2 to 6; invalid values use 4.         |
| `dismissible` | `boolean`      | `false` | Adds a close button and space for it.                    |
| `open`        | `boolean`      | `true`  | Named model controlling whether the alert exists.        |

Use `important` together with a `color`: without one, the dark theme gives white text on a light background.

## Slots, events and attributes

The `icon` slot is a decorative direct child of the alert. The `title` slot replaces the title prop and always creates a heading. A provided default slot is wrapped in `alert-description` when there is a heading; otherwise it sits directly in the alert and keeps the alert's text colour. Slot content may carry Tabler's `alert-link` or `alert-action` classes.

Closing emits `update:open` with `false` and removes the alert. Bind `v-model:open` and set it to `true` to show it again. Native attributes, including `id` and `role`, pass through to the root `div`.

## Accessibility

No role is set by default. Add `role="alert"` only for a message that appears in response to something the user did: it interrupts a screen reader. Leave the role off a message present when the page loads. A consumer can also pass `role="status"` for a polite announcement.

The native close button is named by `locale.close`. Closing removes the focused button, so move focus to a sensible place in an `@update:open` handler; the component cannot know where.

## Color contrast

Tabler's theme decides contrast; the component adds no color of its own. Measured with axe-core against `@tabler/core` 1.7.5's default theme at the default font size, the default alert's text and heading meet WCAG AA in both light and dark themes. These pairs fall below AA's 4.5:1 contrast requirement for normal text:

- Light theme: the default alert's description (`#737373` on `#eeeeee`) is 4.08:1, the `danger` alert's heading (`#d63939` on `#fef0ef`) is 4.2:1, its description (`#737373` on `#fef0ef`) is 4.27:1, and the `warning` alert's text (`#f59f00` on `#fff8f0`) is 2.02:1.
- Dark theme: the `danger` alert's heading (`#d63939` on `#342928`) is 3.01:1.

The specs do not measure the other colors or `important` alerts. A project needing WCAG AA should check its own theme's alert colors. The opt-in [AA mode](./badge.md#color-contrast) is not measured on alerts.
