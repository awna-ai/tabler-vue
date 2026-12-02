---
title: Image check
since: '@tabler/core 1.6.0'
---

# Image check

Import `TImageCheck`, and the type `TImageCheckOption`, from `tabler-vue`. It is Tabler's image check
(`form-imagecheck`): radios or checkboxes with a picture as each option, in a row, with a required group label. Its
`v-model` is the chosen option's value, or with `multiple`, an array of the checked values. Inside a
[`TFormField`](./form-field.md) it takes the field's description, `required` and validation state.

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { TAvatar, TFormField, TImageCheck, type TImageCheckOption } from 'tabler-vue'

const layout = ref<string>()
const people = ref<readonly string[]>([])
const layouts: TImageCheckOption[] = [
  { value: 'grid', label: 'Grid', src: '/layouts/grid.png' },
  { value: 'list', label: 'List', src: '/layouts/list.png' },
  { value: 'board', label: 'Board', src: '/layouts/board.png', disabled: true },
]
const team: TImageCheckOption[] = [
  { value: 'ada', label: 'Ada Lovelace', src: '/people/ada.jpg' },
  { value: 'alan', label: 'Alan Turing' },
]
</script>

<template>
  <TFormField feedback="Pick a layout." :invalid="!layout" required>
    <TImageCheck v-model="layout" label="Layout" :options="layouts" :columns="3" captions />
  </TFormField>
  <TImageCheck v-model="people" label="Reviewers" :options="team" multiple>
    <template #image="{ option }">
      <TAvatar :src="option.src" :initials="option.label.slice(0, 2)" size="xl" />
    </template>
  </TImageCheck>
</template>
```

## Props

| Prop       | Type                                       | Default  | Meaning                                                                                                         |
| ---------- | ------------------------------------------ | -------- | --------------------------------------------------------------------------------------------------------------- |
| `v-model`  | `string \| readonly string[] \| undefined` | —        | One choice: the chosen option's value. `multiple`: the checked options' values, in the order they were checked. |
| `label`    | `string`                                   | —        | Required. The group's label, which names the group.                                                             |
| `options`  | `readonly TImageCheckOption[]`             | —        | Required. One item per option.                                                                                  |
| `multiple` | `boolean`                                  | `false`  | Checkboxes instead of radios, and an array `v-model`.                                                           |
| `columns`  | `'auto' \| 2 \| 3 \| 4 \| 6`               | `'auto'` | How many items share a row: `'auto'` sizes each to its picture (`col-auto`); a number splits the row evenly.    |
| `captions` | `boolean`                                  | `false`  | Shows each option's `label` under its picture (`form-imagecheck-caption`).                                      |
| `name`     | `string`                                   | —        | The inputs' shared `name`. Radios with none get one from Vue's `useId`; checkboxes with none have none.         |
| `disabled` | `boolean`                                  | `false`  | Disables every item.                                                                                            |
| `invalid`  | `boolean`                                  | `false`  | Marks every input invalid (`aria-invalid`), as well as the field's state.                                       |
| `valid`    | `boolean`                                  | `false`  | Accepted for the field's sake; Tabler draws no valid state on an image check, so it adds no class.              |

A `TImageCheckOption` is `{ value: string, label: string, src?: string, disabled?: boolean }`. Each option's `value`
must be unique in its group. `src` is the picture's URL, bound as the `img`'s `src` attribute, and is needed unless
the `image` slot draws the picture; its scheme is the app's to trust, as for any `src`. The `image` slot replaces the
picture, for example with an avatar: it receives `{ option }` and renders inside Tabler's `form-imagecheck-image`
span. Give the avatar no `label` of its own: the input already carries the option's name. Other attributes, `class`
included, go on the group's root, the element with `role="radiogroup"` (or `role="group"` with `multiple`). The group
has no `required` prop: it is required through its `TFormField`.

The `v-model`'s type is the union of both modes, as a [select group's](./select-group.md) is. Bind a `string` ref to a
single group and a `string[]` ref to a `multiple` one; a model of the other shape reads as nothing chosen. An explicit
`@update:model-value` handler receives the union, so narrow it before you assign it. A multiple group writes a new
array on each change and keeps values that match no option.

## Behaviour and accessibility

- The inputs are native and stay in the markup, hidden under the picture by Tabler's CSS but focusable, so the
  browser's keys apply. A single group's radios share one `name`: Tab enters on the checked radio (or the first enabled
  one), and the arrow keys move and check, skipping disabled radios and wrapping. A multiple group's checkboxes each
  take a Tab stop and toggle with Space. A press on a picture chooses it.
- A picture is not a name: each input is named by its option's `label` (`aria-label`), and the picture's `alt` is
  empty so the name is not read twice. With `captions`, the caption shows the same words.
- Tabler marks the chosen pictures with a check mark (a dot on a radio) and a primary border, so the choice does not
  rest on colour alone. It draws nothing for a disabled item: say why it cannot be chosen in the field's hint.
- With no `name`, a single group's generated one is the same on the server and in the browser, and is what a native
  form submits, so give a group inside a `<form>` its `name`. It is unique within one Vue app: with two apps on one
  page, set each app's `app.config.idPrefix`.
- A parent that rejects or changes a press leaves the items as its model says.
- The group is named by its `label` (`aria-labelledby`). Its inputs take no ids, so a field's label (`for`) cannot
  point at it: give the group its `label`, not the field.
- Inside a field, the group is described by the field, every input carries its invalid state, and the field's
  `required` marks the group's label with Tabler's asterisk. It sets `required` on every radio, never on a checkbox.
- Tabler draws no invalid or valid state on the items: show it with the field's feedback.
- Tabler's palette: Tabler fades an unchecked picture to 0.64 opacity, so text inside one, such as an avatar's
  initials, falls under WCAG AA in the light theme (measured 2.28:1 for an extra-large avatar's initials). A checked
  item and the dark theme pass. The specs turn axe's contrast rule off for that case, and in the light theme for a
  group inside an invalid field, whose feedback colour falls under AA as the form field's page says.
