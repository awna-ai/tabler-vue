---
title: Input
since: '@tabler/core 1.6.0'
---

# Input

Import `TInput`, and the type `TInputType`, from `tabler-vue`. It is Tabler's text input (`form-control`) with
`v-model`. Inside a [`TFormField`](./form-field.md) it takes the field's id, description, `required` and validation
state.

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { TFormField, TInput } from 'tabler-vue'

const name = ref('')
</script>

<template>
  <TFormField label="Name">
    <TInput v-model="name" placeholder="Your name" />
  </TFormField>
</template>
```

## Props

| Prop        | Type                   | Default  | Meaning                                                                                            |
| ----------- | ---------------------- | -------- | -------------------------------------------------------------------------------------------------- |
| `v-model`   | `string \| undefined`  | —        | The value. With none the control is empty. A `number` input writes a string too, unless `.number`. |
| `type`      | `TInputType`           | `'text'` | `text`, `email`, `password`, `search`, `tel`, `url`, `number`, or a date or time type.             |
| `size`      | `'sm' \| 'md' \| 'lg'` | `'md'`   | `form-control-sm` or `form-control-lg`.                                                            |
| `plaintext` | `boolean`              | `false`  | Shows the value as plain text (`form-control-plaintext`), read-only.                               |
| `readonly`  | `boolean`              | `false`  | A read-only control: focusable and copyable, not editable.                                         |
| `disabled`  | `boolean`              | `false`  | A disabled control.                                                                                |
| `invalid`   | `boolean`              | `false`  | Marks the control invalid (`is-invalid`, `aria-invalid`), as well as the field's state.            |
| `valid`     | `boolean`              | `false`  | Marks the control valid (`is-valid`). An invalid state, its own or the field's, wins.              |

The date and time types are `date`, `time`, `datetime-local`, `month` and `week`. Checks, radios, ranges, colours and
files have their own components. Other attributes (`placeholder`, `name`, `autocomplete`, `aria-label`) go on the
`input`. Set the id with the field's `controlId`: an `id` on the control replaces the field's, and the label then names
nothing. An `aria-describedby` you set replaces the field's.

## Behaviour and accessibility

- Typing writes `v-model` on each input event, as a string even for a `number` input. Nothing is written while an IME composition runs;
  its end writes the composed text. A change your app makes to `v-model` shows in the control.
- `v-model.trim` and `v-model.number` apply as the value is written (`.number` writes a number when the text parses as
  one). `.lazy` does nothing: the value is written on each input event.
- The control's own `invalid` and `valid` mark only the control. The field's feedback follows the field's props.
- Outside a field the control has no id or description: give it an accessible name with `aria-label`, or a label of
  your own.
- Feedback and hints belong to the field: `TInput` renders only the `input`, so its attributes fall through to it.
