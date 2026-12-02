---
title: Select group
since: '@tabler/core 1.6.0'
---

# Select group

Import `TSelectGroup`, and the type `TChoiceOption`, from `tabler-vue`. It is Tabler's select group
(`form-selectgroup`): radios or checkboxes styled as buttons, pills or boxes, with a required group label. Its
`v-model` is the chosen option's value, or with `multiple`, an array of the checked values. Inside a
[`TFormField`](./form-field.md) it takes the field's description, `required` and validation state.

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { TFormField, TSelectGroup, type TChoiceOption } from 'tabler-vue'

const plan = ref<string>()
const tags = ref<readonly string[]>([])
const plans: TChoiceOption[] = [
  { value: 'free', label: 'Free', description: 'For one person.' },
  { value: 'team', label: 'Team', description: 'Up to ten people.' },
  { value: 'old', label: 'Legacy', disabled: true },
]
const languages: TChoiceOption[] = [
  { value: 'html', label: 'HTML' },
  { value: 'css', label: 'CSS' },
  { value: 'js', label: 'JavaScript' },
]
</script>

<template>
  <TFormField feedback="Pick a plan." :invalid="!plan" required>
    <TSelectGroup v-model="plan" label="Plan" :options="plans" variant="boxes" vertical />
  </TFormField>
  <TSelectGroup v-model="tags" label="Languages" :options="languages" multiple variant="pills" />
</template>
```

## Props

| Prop       | Type                                       | Default     | Meaning                                                                                                           |
| ---------- | ------------------------------------------ | ----------- | ----------------------------------------------------------------------------------------------------------------- |
| `v-model`  | `string \| readonly string[] \| undefined` | —           | One choice: the chosen option's value. `multiple`: the checked options' values, in the order they were checked.   |
| `label`    | `string`                                   | —           | Required. The group's label, which names the group.                                                               |
| `options`  | `readonly TChoiceOption[]`                 | —           | Required. One item per option.                                                                                    |
| `multiple` | `boolean`                                  | `false`     | Checkboxes instead of radios, and an array `v-model`.                                                             |
| `variant`  | `'default' \| 'pills' \| 'boxes'`          | `'default'` | `form-selectgroup-pills` or `form-selectgroup-boxes`.                                                             |
| `vertical` | `boolean`                                  | `false`     | Stacks the items (`form-selectgroup-vertical d-flex`); default and boxes items fill the width, pills keep theirs. |
| `name`     | `string`                                   | —           | The inputs' shared `name`. Radios with none get one from Vue's `useId`; checkboxes with none have none.           |
| `disabled` | `boolean`                                  | `false`     | Disables every item.                                                                                              |
| `invalid`  | `boolean`                                  | `false`     | Marks every input invalid (`aria-invalid`), as well as the field's state.                                         |
| `valid`    | `boolean`                                  | `false`     | Accepted for the field's sake; Tabler draws no valid state on a select group, so it adds no class.                |

A `TChoiceOption` is `{ value: string, label: string, description?: string, disabled?: boolean }`. Each option's
`value` must be unique in its group. An option's `description` shows only in the `boxes` variant, under its title.
Other attributes, `class` included, go on the group's root, the element with `role="radiogroup"` (or `role="group"`
with `multiple`). The group has no `required` prop: it is required through its `TFormField`. Items show their label
as text; there is no slot for an icon yet.

The `v-model`'s type is the union of both modes. Bind a `string` ref to a single group and a `string[]` ref to a
`multiple` one; a model of the other shape reads as nothing chosen. `v-model` type-checks either way, but an explicit
`@update:model-value` handler receives the union, so narrow it (`typeof value === 'string'`) before you assign it. A
multiple group writes a new array on each change and keeps values that match no option.

## Behaviour and accessibility

- The inputs are native and stay in the markup, hidden by Tabler's CSS but focusable, so the browser's keys apply. A
  single group's radios share one `name`: Tab enters on the checked radio (or the first enabled one), and the arrow keys move and
  check, skipping disabled radios and wrapping. A multiple group's checkboxes each take a Tab stop and toggle with
  Space. A press anywhere on an item chooses it.
- With no `name`, a single group's generated one is the same on the server and in the browser, and is what a native
  form submits, so give a group inside a `<form>` its `name`. It is unique within one Vue app: with two apps on one
  page, set each app's `app.config.idPrefix`.
- A parent that rejects or changes a press leaves the items as its model says.
- The group is named by its `label` (`aria-labelledby`). Its inputs take no ids, so a field's label (`for`) cannot
  point at it: give the group its `label`, not the field.
- Inside a field, the group is described by the field, every input carries its invalid state, and the field's
  `required` marks the group's label with Tabler's asterisk. It sets `required` on every radio, never on a checkbox.
- Tabler draws no invalid or valid state on the items themselves: show it with the field's feedback.
- Tabler's palette: a checked item falls under WCAG AA in the dark theme (its primary text on the primary tint measures
  3.23:1), and in the light theme a checked box's description measures 4.29:1 on the same tint. An unchecked group
  passes in both themes. The specs turn axe's contrast rule off for those checked states, and in the light theme for a
  group inside an invalid field, whose feedback colour falls under AA as the form field's page says.
