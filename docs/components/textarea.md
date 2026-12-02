---
title: Textarea
since: '@tabler/core 1.6.0'
---

# Textarea

Import `TTextarea` from `tabler-vue`. It is Tabler's textarea (`form-control`) with `v-model`. Inside a
[`TFormField`](./form-field.md) it takes the field's id, description, `required` and validation state.

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { TFormField, TTextarea } from 'tabler-vue'

const notes = ref('')
</script>

<template>
  <TFormField label="Notes" hint="Plain text only.">
    <TTextarea v-model="notes" :rows="6" />
  </TFormField>
</template>
```

## Props

| Prop       | Type                   | Default | Meaning                                                                                  |
| ---------- | ---------------------- | ------- | ---------------------------------------------------------------------------------------- |
| `v-model`  | `string \| undefined`  | —       | The text. With none the textarea is empty.                                               |
| `rows`     | `number`               | —       | The visible rows. With none the browser's default applies.                               |
| `size`     | `'sm' \| 'md' \| 'lg'` | `'md'`  | `form-control-sm` or `form-control-lg`.                                                  |
| `readonly` | `boolean`              | `false` | A read-only textarea.                                                                    |
| `disabled` | `boolean`              | `false` | A disabled textarea.                                                                     |
| `invalid`  | `boolean`              | `false` | Marks the textarea invalid (`is-invalid`, `aria-invalid`), as well as the field's state. |
| `valid`    | `boolean`              | `false` | Marks the textarea valid (`is-valid`). An invalid state, its own or the field's, wins.   |

Other attributes (`placeholder`, `name`, `maxlength`, `aria-label`) go on the `textarea`. Set the id with the field's
`controlId`: an `id` on the textarea replaces the field's, and the label then names nothing. An `aria-describedby` you
set replaces the field's.

## Behaviour and accessibility

- Typing writes `v-model`, new lines included, and a change your app makes to `v-model` shows in the textarea.
- `v-model.trim` and `v-model.number` apply as the text is written. `.lazy` does nothing: the text is written on each
  input event.
- The textarea's own `invalid` and `valid` mark only the textarea. The field's feedback follows the field's props.
- Outside a field the textarea has no id or description: give it an accessible name with `aria-label`, or a label of
  your own.
