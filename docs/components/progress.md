---
title: Progress
since: '@tabler/core 1.6.0'
---

# Progress

Import `TProgress` and the `ProgressSegment` type from `tabler-vue`.

```vue
<script setup lang="ts">
import { TProgress, type ProgressSegment } from 'tabler-vue'

const segments: readonly ProgressSegment[] = [
  { value: 30, color: 'primary', label: 'Used' },
  { value: 20, color: 'warning', label: 'Reserved' },
]
</script>

<template>
  <TProgress :value="40" label="Upload" />
  <TProgress :segments="segments" size="sm" />
</template>
```

## Props

| Prop            | Type                         | Default           | Meaning                                                                                                                  |
| --------------- | ---------------------------- | ----------------- | ------------------------------------------------------------------------------------------------------------------------ |
| `value`         | `number`                     | `0`               | Current single-bar value, clamped to 0–max; non-finite values use 0.                                                     |
| `max`           | `number`                     | `100`             | Finite positive maximum; invalid values use 100.                                                                         |
| `color`         | `TablerColor`                | —                 | Bar background colour; invalid values add no class.                                                                      |
| `striped`       | `boolean`                    | `false`           | Draws stripes.                                                                                                           |
| `animated`      | `boolean`                    | `false`           | Moves stripes only when `striped` is also true.                                                                          |
| `indeterminate` | `boolean`                    | `false`           | Unknown progress; omits the current ARIA value and inline width, ignoring stripes.                                       |
| `size`          | `ProgressSize`               | `'md'`            | `'sm'`, `'md'`, `'lg'`, or `'xl'`; invalid values use md. Tabler has a fourth height beyond the shared sizes.            |
| `label`         | `string`                     | `locale.progress` | Trimmed name of the quantity being measured.                                                                             |
| `segments`      | `readonly ProgressSegment[]` | —                 | Only non-null object entries are kept. At least one remaining entry selects stacked mode; otherwise single mode is used. |

Each `ProgressSegment` has `value: number` and optional `color: TablerColor`, `label: string`, `striped: boolean`, and `animated: boolean`. Each value is clamped against the shared `max`. Stacked mode ignores the single-mode `value`, `color`, `striped`, `animated`, `indeterminate`, and `label` props. Keep the segments' sum at or under `max`; over-full segments shrink in proportion, so the drawn widths no longer match their values, while each segment's `aria-valuenow` still reports its own clamped value.

## Slots, events and attributes

There are no slots or component events. Native attributes pass through to the root `div`. A single track has `role="progressbar"`; the stacked root has no role or label, and each segment is its own progress bar. Size classes apply to both the stacked root and its tracks.

## Accessibility

Give every bar a `label` naming what it measures and every segment its own label. A blank label falls back to `locale.progress` (`'Progress'`). Determinate bars expose a minimum of 0, the safe maximum and the clamped current value. Indeterminate bars omit `aria-valuenow`.

In Tabler 1.6.0 and 1.7.5, reduced motion stops the striped animation. For indeterminate progress, the CSS sets the `::before` animation duration to 3s; it does not stop the animation or change `::after`'s 1.5s duration.

## Color contrast

Bars contain no text. Browser specs enable axe's contrast rule for labelled single, coloured striped, indeterminate and stacked examples in both themes. This does not measure bar-to-track graphical contrast. Check that distinction in your own theme.
