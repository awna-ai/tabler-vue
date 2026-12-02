---
title: Segmented control
since: '@tabler/core 1.6.0'
---

# Segmented control

Import `TSegmentedControl`, and the type `TSegmentedOption`, from `tabler-vue`. It is a single choice between a few
options, shown as Tabler's segmented control and announced as a radio group.

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { TSegmentedControl, type TSegmentedOption } from 'tabler-vue'

const period = ref('weekly')
const periods: TSegmentedOption[] = [
  { value: 'daily', label: 'Daily' },
  { value: 'weekly', label: 'Weekly' },
  { value: 'monthly', label: 'Monthly' },
]
</script>

<template>
  <TSegmentedControl v-model="period" :options="periods" label="Period" />
</template>
```

## Props

| Prop       | Type                          | Default | Meaning                                                                         |
| ---------- | ----------------------------- | ------- | ------------------------------------------------------------------------------- |
| `options`  | `readonly TSegmentedOption[]` | —       | The options, in order. Each `value` must be unique among them.                  |
| `label`    | `string`                      | —       | The group's accessible name.                                                    |
| `v-model`  | `string \| undefined`         | —       | The checked option's `value`. With none, or one no option has, none is checked. |
| `size`     | `'sm' \| 'md' \| 'lg'`        | `'md'`  | `nav-sm` or `nav-lg`.                                                           |
| `vertical` | `boolean`                     | `false` | Stacks the options in a column (`nav-segmented-vertical`).                      |
| `fill`     | `boolean`                     | `false` | Stretches the control across its container (`w-100`).                           |
| `disabled` | `boolean`                     | `false` | Disables every option.                                                          |

`TSegmentedOption` has `value` and `label` (strings) and an optional `disabled`.

## Slots

| Slot     | Props                 | Replaces                                                |
| -------- | --------------------- | ------------------------------------------------------- |
| `option` | `{ option, checked }` | An option's label, for an icon beside or instead of it. |

## Behaviour and accessibility

- The control is a `radiogroup` named by `label`, with each option a `radio` button carrying `aria-checked`; the
  checked one also takes Tabler's `active` class. It uses Reka UI's roving focus, the one the tabs use.
- A press checks an option and writes its `value` to `v-model`. A change your app makes to `v-model` checks that option.
  A missing `v-model`, or a value no option has, checks nothing and is not written back.
- Tab enters on the checked option, or the first one when none is checked, and Space checks the focused option. The
  arrow keys in either axis move between options and check each one as it is reached, as native radios do; disabled
  options are skipped, and the keys wrap. In a right-to-left layout (`dir` from `TConfigProvider`) the left and right
  keys swap.
- A disabled option is a disabled button, so a press does nothing.
- An `option` slot that shows only an icon must give the option a name, such as a `visually-hidden` span with the
  label.
- Tabler's palette: an unchecked option's text in the light theme is `#737373` on `#f5f5f5`, 4.34:1, just under WCAG
  AA's 4.5:1 for text. The dark theme passes. A project that needs AA should check its own theme.
