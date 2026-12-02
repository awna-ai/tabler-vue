---
title: Radio
since: '@tabler/core 1.6.0'
---

# Radio

Import `TRadio`, and the type `TChoiceOption`, from `tabler-vue`. It is a group of Tabler's radios (`form-check`) with
a required group label; its `v-model` is the checked option's value. Inside a [`TFormField`](./form-field.md) it takes
the field's description, `required` and validation state.

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { TFormField, TRadio, type TChoiceOption } from 'tabler-vue'

const size = ref<string>()
const sizes: TChoiceOption[] = [
  { value: 'sm', label: 'Small' },
  { value: 'md', label: 'Medium', description: 'Most people pick this one.' },
  { value: 'lg', label: 'Large', disabled: true },
]
</script>

<template>
  <TFormField feedback="Pick a size." :invalid="!size" required>
    <TRadio v-model="size" label="Size" :options="sizes" />
  </TFormField>
</template>
```

## Props

| Prop       | Type                       | Default | Meaning                                                                                |
| ---------- | -------------------------- | ------- | -------------------------------------------------------------------------------------- |
| `v-model`  | `string \| undefined`      | —       | The checked option's value. With none, or a value no option has, nothing is checked.   |
| `label`    | `string`                   | —       | Required. The group's label, which names the group.                                    |
| `options`  | `readonly TChoiceOption[]` | —       | Required. One radio per option.                                                        |
| `inline`   | `boolean`                  | `false` | Lays the radios out in a row (`form-check-inline`).                                    |
| `name`     | `string`                   | —       | The radios' shared `name`. With none, the group makes one with Vue's `useId`.          |
| `disabled` | `boolean`                  | `false` | Disables every radio.                                                                  |
| `invalid`  | `boolean`                  | `false` | Marks the radios invalid (`is-invalid`, `aria-invalid`), as well as the field's state. |
| `valid`    | `boolean`                  | `false` | Marks the radios valid (`is-valid`). An invalid state, its own or the field's, wins.   |

A `TChoiceOption` is `{ value: string, label: string, description?: string, disabled?: boolean }`. Each option's
`value` must be unique in its group. Other attributes, `class` included, go on the group's root, the element with
`role="radiogroup"`.

## Behaviour and accessibility

- The radios are native and share one `name`, so the browser's own radio keys apply: Tab enters the group on the
  checked radio (or the first), and the arrow keys move and check, skipping disabled radios and wrapping. A press
  anywhere on a radio's label checks it.
- With no `name`, the generated one (`v-3`, say) is the same on the server and in the browser, and is what a native
  form submits, so give a group inside a `<form>` its `name`. It is unique within one Vue app: with two apps on one
  page, set each app's `app.config.idPrefix`, or two unnamed groups could act as one.
- A parent that rejects or changes a press leaves the radios as its model says.
- An option's `description` sits inside its label, as in Tabler's markup, so a screen reader reads it as part of the
  radio's name.
- The group is a `role="radiogroup"` named by its `label` (`aria-labelledby`). Its radios take no ids, so a field's
  label (`for`) cannot point at the group: give the group its `label`, not the field.
- Inside a field, the group is described by the field, and the field's `required` sets `required` on every radio and
  marks the group's label with Tabler's asterisk.
- Tabler's palette: in the light theme the invalid label's red and the valid label's green fall under WCAG AA on the
  default body background, as the [form field's](./form-field.md) feedback does. The dark theme passes.
