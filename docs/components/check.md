---
title: Check
since: '@tabler/core 1.6.0'
---

# Check

Import `TCheck`, and the type `TChoiceOption`, from `tabler-vue`. It is Tabler's checkbox (`form-check`): one check
with a boolean `v-model`, or, with `options`, a labelled group of checks whose `v-model` is an array of the checked
values. Inside a [`TFormField`](./form-field.md) it takes the field's description and validation state.

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { TCheck, TFormField, type TChoiceOption } from 'tabler-vue'

const remember = ref(false)
const toppings = ref<string[]>([])
const options: TChoiceOption[] = [
  { value: 'cheese', label: 'Cheese' },
  { value: 'olives', label: 'Olives', description: 'Green and black.' },
  { value: 'onion', label: 'Onion', disabled: true },
]
</script>

<template>
  <TCheck v-model="remember" label="Remember me" />

  <TFormField hint="Pick any." feedback="Pick at least one." :invalid="toppings.length === 0">
    <TCheck v-model="toppings" label="Toppings" :options="options" inline />
  </TFormField>
</template>
```

## Props

| Prop          | Type                                        | Default | Meaning                                                                                   |
| ------------- | ------------------------------------------- | ------- | ----------------------------------------------------------------------------------------- |
| `v-model`     | `boolean \| readonly string[] \| undefined` | —       | One check: whether it is checked. A group: the checked options' values, in checked order. |
| `label`       | `string`                                    | —       | One check: its text. A group: the group's label, which names the group.                   |
| `description` | `string`                                    | —       | One check: smaller text under its label (`form-check-description`).                       |
| `options`     | `readonly TChoiceOption[]`                  | —       | Makes a group: one check per option.                                                      |
| `inline`      | `boolean`                                   | `false` | Lays the checks out in a row (`form-check-inline`).                                       |
| `name`        | `string`                                    | —       | The `name` on each checkbox, for a native form.                                           |
| `disabled`    | `boolean`                                   | `false` | Disables the check, or every check in the group.                                          |
| `invalid`     | `boolean`                                   | `false` | Marks the checks invalid (`is-invalid`, `aria-invalid`), as well as the field's state.    |
| `valid`       | `boolean`                                   | `false` | Marks the checks valid (`is-valid`). An invalid state, its own or the field's, wins.      |

A `TChoiceOption` is `{ value: string, label: string, description?: string, disabled?: boolean }`. Each option's
`value` must be unique in its group.

One check reads only `true` as checked. Vue's native checkbox idiom of an array `v-model` with a `value` on each box
is not supported: a single `TCheck` bound to an array shows unchecked, and a press writes `true` over it. Use
`options` for a group. Because the model is one type for both modes, an `@update:model-value` handler of your own
receives `boolean | readonly string[] | undefined` and narrows it (`Array.isArray`); `v-model` needs no narrowing.

## Slots

| Slot      | Holds                                                                           |
| --------- | ------------------------------------------------------------------------------- |
| `default` | One check: its label's content, in place of `label` (a link to the terms, say). |

## Attributes

- **One check:** `class` and `style` go on the root `label` (`form-check`); every other attribute (`aria-label`,
  `value`, an `id`) goes on the `input`. An `id` or `aria-describedby` you set replaces the field's.
- **A group:** every attribute goes on the group's root, the element with `role="group"`.

## Behaviour and accessibility

- Each checkbox sits inside its own `label`, so a press anywhere on the label toggles it, and Space toggles the
  focused one. A change your app makes to `v-model` shows in the checks, and a parent that rejects or changes a press
  leaves the boxes as its model says.
- A `description` sits inside the label, as in Tabler's markup, so a screen reader reads it as part of the check's
  name.
- A group is a `role="group"` named by its `label` (`aria-labelledby`); with no `label`, name it with `aria-label`.
  Its checks take no ids, so a field's label (`for`) cannot point at a group: give the group its `label`, not the
  field.
- A group writes a new array on each change, never changing the one you passed. A model that is not an array reads as
  nothing checked. Values in it that match no option are kept as they are.
- Inside a field, one check takes the field's id, `required` and description, and a required field marks its label
  with Tabler's asterisk (`form-check-label required`). A group is described by the field, and
  the field's `required` marks the group's label with Tabler's asterisk only: a native `required` on a checkbox means
  that one box must be checked, so the group sets none. Check "at least one" in your app.
- Tabler's palette: in the light theme the invalid label's red and the valid label's green fall under WCAG AA on the
  default body background, as the [form field's](./form-field.md) feedback does. The dark theme passes.
