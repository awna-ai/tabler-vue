---
title: Color input
since: '@tabler/core 1.6.0'
---

# Color input

Import `TColorInput`, and the types `TColorInputOption` and `TColorInputColor`, from `tabler-vue`. It is Tabler's
color check (`form-colorinput`): radios or checkboxes drawn as colour swatches, in a row, with a required group
label. Its `v-model` is the chosen option's value, or with `multiple`, an array of the checked values. Inside a
[`TFormField`](./form-field.md) it takes the field's description, `required` and validation state.

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { TColorInput, TFormField, type TColorInputOption } from 'tabler-vue'

const theme = ref<string>('ocean')
const labels = ref<readonly string[]>([])
const themes: TColorInputOption[] = [
  { value: 'ocean', label: 'Ocean', color: 'blue' },
  { value: 'forest', label: 'Forest', color: 'green' },
  { value: 'snow', label: 'Snow', color: 'white' },
]
const colours: TColorInputOption[] = [
  { value: 'urgent', label: 'Urgent: red', color: 'red' },
  { value: 'later', label: 'Later: yellow', color: 'yellow' },
]
</script>

<template>
  <TFormField required>
    <TColorInput v-model="theme" label="Theme" :options="themes" rounded />
  </TFormField>
  <TColorInput v-model="labels" label="Labels" :options="colours" multiple />
</template>
```

## Props

| Prop       | Type                                       | Default | Meaning                                                                                                         |
| ---------- | ------------------------------------------ | ------- | --------------------------------------------------------------------------------------------------------------- |
| `v-model`  | `string \| readonly string[] \| undefined` | —       | One choice: the chosen option's value. `multiple`: the checked options' values, in the order they were checked. |
| `label`    | `string`                                   | —       | Required. The group's label, which names the group.                                                             |
| `options`  | `readonly TColorInputOption[]`             | —       | Required. One swatch per option.                                                                                |
| `multiple` | `boolean`                                  | `false` | Checkboxes instead of radios, and an array `v-model`.                                                           |
| `rounded`  | `boolean`                                  | `false` | Round swatches (`rounded-circle`).                                                                              |
| `name`     | `string`                                   | —       | The inputs' shared `name`. Radios with none get one from Vue's `useId`; checkboxes with none have none.         |
| `disabled` | `boolean`                                  | `false` | Disables every swatch.                                                                                          |
| `invalid`  | `boolean`                                  | `false` | Marks every input invalid (`aria-invalid`), as well as the field's state.                                       |
| `valid`    | `boolean`                                  | `false` | Accepted for the field's sake; Tabler draws no valid state on a color input, so it adds no class.               |

A `TColorInputOption` is `{ value: string, label: string, color: TColorInputColor, disabled?: boolean }`. Each
option's `value` must be unique in its group. `color` is one of Tabler's colours (`primary`, `secondary`, `success`,
`info`, `warning`, `danger`, `light`, `dark`, `muted`, `blue`, `azure`, `indigo`, `purple`, `pink`, `red`, `orange`,
`yellow`, `lime`, `green`, `teal`, `cyan`) or `white`, and paints the swatch with its `bg-*` class; a colour outside
that list paints nothing. On `white` and `light` the swatch takes `form-colorinput-light`, so its check mark is dark.
Other attributes, `class` included, go on the group's root, the element with `role="radiogroup"` (or `role="group"`
with `multiple`). The group has no `required` prop: it is required through its `TFormField`. For a free choice of any
colour, use a native `<input type="color" class="form-control form-control-color">`; it is not part of this component.

The `v-model`'s type is the union of both modes, as a [select group's](./select-group.md) is. Bind a `string` ref to a
single group and a `string[]` ref to a `multiple` one; a model of the other shape reads as nothing chosen. An explicit
`@update:model-value` handler receives the union, so narrow it before you assign it. A multiple group writes a new
array on each change and keeps values that match no option.

## Behaviour and accessibility

- The inputs are native and stay in the markup, hidden under the swatch by Tabler's CSS but focusable, so the
  browser's keys apply. A single group's radios share one `name`: Tab enters on the checked radio (or the first enabled
  one), and the arrow keys move and check, skipping disabled radios and wrapping. A multiple group's checkboxes each
  take a Tab stop and toggle with Space. A press on a swatch chooses it.
- A swatch has no text: each input is named by its option's `label` (`aria-label`). Name what the colour means where
  it means something (`Urgent: red`), since a colour alone tells some people nothing.
- Tabler marks a chosen swatch with a check mark, so the choice does not rest on colour alone, but on some colours
  the mark is faint (see the palette note below). It draws nothing for a disabled swatch: say why it cannot be chosen
  in the field's hint.
- With no `name`, a single group's generated one is the same on the server and in the browser, and is what a native
  form submits, so give a group inside a `<form>` its `name`. It is unique within one Vue app: with two apps on one
  page, set each app's `app.config.idPrefix`.
- A parent that rejects or changes a press leaves the swatches as its model says.
- The group is named by its `label` (`aria-labelledby`). Its inputs take no ids, so a field's label (`for`) cannot
  point at it: give the group its `label`, not the field.
- Inside a field, the group is described by the field, every input carries its invalid state, and the field's
  `required` marks the group's label with Tabler's asterisk. It sets `required` on every radio, never on a checkbox.
- Tabler draws no invalid or valid state on the swatches: show it with the field's feedback.
- Tabler's palette: Tabler's white check mark falls under WCAG's 3:1 for non-text marks on some swatches, measured in
  both themes on Tabler 1.6.0 and 1.7.5: `yellow` and `warning` 2.13:1, `lime` 2.44:1, `green` and `success` 2.74:1,
  and in the dark theme `secondary` 2.52:1, and on 1.7.5 `muted` too. A `white` or `light` swatch on the light theme's
  page and a `dark` one on the dark theme's show only by their thin border. axe does not measure the mark, so the
  specs cannot catch it: where the choice matters, pick colours with a clear mark and keep the option's name in its
  label. In the light theme the invalid and valid colours of the field's feedback also fall under AA on the default
  body background, as the [form field's](./form-field.md) page says.
