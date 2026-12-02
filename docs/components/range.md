---
title: Range
since: '@tabler/core 1.6.0'
---

# Range

Import `TRange` from `tabler-vue`. It is Tabler's range slider (`form-range`), a native `<input type="range">`; its
`v-model` is a number. Inside a [`TFormField`](./form-field.md) it takes the field's id, label, description and
validation state.

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { TFormField, TRange } from 'tabler-vue'

const volume = ref(40)
</script>

<template>
  <TFormField label="Volume" :hint="`${volume} of 100`">
    <TRange v-model="volume" :min="0" :max="100" :step="10" />
  </TFormField>
</template>
```

## Props

| Prop       | Type                  | Default | Meaning                                                                                     |
| ---------- | --------------------- | ------- | ------------------------------------------------------------------------------------------- |
| `v-model`  | `number \| undefined` | —       | The range's value. Empty shows the browser's default, the middle of the range.              |
| `min`      | `number`              | —       | The lowest value. Without it the browser's is `0`.                                          |
| `max`      | `number`              | —       | The highest value. Without it the browser's is `100`.                                       |
| `step`     | `number \| 'any'`     | —       | The step between values. Without it the browser's is `1`; `'any'` allows any value.         |
| `disabled` | `boolean`             | `false` | Disables the range.                                                                         |
| `invalid`  | `boolean`             | `false` | Marks the range invalid (`aria-invalid`), as well as the field's state.                     |
| `valid`    | `boolean`             | `false` | Marks the range valid. Tabler draws no valid state on a range, so it changes nothing shown. |

Other attributes, `class`, `name`, `aria-label` and `aria-valuetext` included, go on the `<input>`. Set the value through
`v-model`, never a `value` attribute: the range sets its value from the model on each render, so a `value`
attribute holds only until the range next renders.

## Behaviour and accessibility

- The range is native, so the browser's own keys apply: the arrow keys move it by its step, and Home and End take it
  to its ends. Each move, by the pointer or a key, writes the model as it happens (the `input` event).
- The range shows its model: after a parent that rejects or changes a move has had its say, and after `min`, `max` or
  `step` change. The browser shows a model outside the range at the nearer end, and one between steps at the nearest
  step, but `TRange` never writes that shown value back: the model stays what the app set until the user moves it.
  The range goes back to its model on the tick after each move, so a parent should decide in its update handler:
  one that accepts a move only after an `await` sees the range jump back to the old model and then forward to the
  accepted one, on every move of a drag. Accept at once, and reject or correct later by setting the model.
- An empty model shows the middle of the range, the middle of new bounds too, and is not written until the user
  moves it. A form submits the value shown.
- Tabler and Bootstrap draw no invalid or valid state on a range, so the state sets only `aria-invalid` and shows
  through the field's feedback. Give the reason in the field's `feedback`.
- A range always has a value, so `required` does not apply to it: a required field marks its label and puts no
  `required` attribute on the range.
- Give a range a name: inside a field the field's `label` names it (`for`), and outside one, an `aria-label`. When the
  number alone does not say enough (a unit, a word for each step), set `aria-valuetext`.
- Tabler's palette: in the light theme the invalid and valid colours of the field's feedback fall under WCAG AA on the
  default body background, as the [form field's](./form-field.md) page says. The dark theme passes.
