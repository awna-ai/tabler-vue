---
title: File input
since: '@tabler/core 1.6.0'
---

# File input

Import `TFileInput` from `tabler-vue`. It is Tabler's file control (`form-control` on a native
`<input type="file">`); its `v-model` is an array of the chosen `File`s. Inside a [`TFormField`](./form-field.md) it
takes the field's id, label, description, `required` and validation state.

```vue
<script setup lang="ts">
import { computed, ref } from 'vue'
import { TFileInput, TFormField } from 'tabler-vue'

const scans = ref<readonly File[]>([])
const tooLarge = computed(() => scans.value.some((file) => file.size > 5_000_000))
</script>

<template>
  <TFormField
    label="Scans"
    hint="PDF or images, up to 5 MB each."
    feedback="A file is too large."
    :invalid="tooLarge"
  >
    <TFileInput v-model="scans" multiple accept="application/pdf,image/*" />
  </TFormField>
</template>
```

## Props

| Prop       | Type                           | Default | Meaning                                                                                               |
| ---------- | ------------------------------ | ------- | ----------------------------------------------------------------------------------------------------- |
| `v-model`  | `readonly File[] \| undefined` | —       | The chosen files, in the order the browser lists them. Left as the app set it until the first choice. |
| `multiple` | `boolean`                      | `false` | Lets the user choose more than one file.                                                              |
| `accept`   | `string`                       | —       | The file types the picker offers (`image/*`, `.pdf`), as the native `accept` attribute.               |
| `size`     | `'sm' \| 'md' \| 'lg'`         | `'md'`  | `form-control-sm` or `form-control-lg`.                                                               |
| `disabled` | `boolean`                      | `false` | Disables the input.                                                                                   |
| `invalid`  | `boolean`                      | `false` | Marks the input invalid (`is-invalid`, `aria-invalid`), as well as the field's state.                 |
| `valid`    | `boolean`                      | `false` | Marks the input valid (`is-valid`). Invalid wins when both are set.                                   |

Other attributes, `class`, `name`, `capture` and `aria-label` included, go on the `<input>`. Each choice writes a new
array; write a new array to change it too, since the input does not watch an array changed in place. Without
`multiple` a user chooses one file at most, and a longer model shows only its first file in the input, so a form
submits that one; the model keeps every file, so an app that sends the model itself sends them all.

## Behaviour and accessibility

- The input is native, so the browser's picker and keys apply, and the browser draws the chosen file names. Each
  choice writes the model, on the input's `change` event.
- Bound with `v-model`, the input shows its model: after a parent that rejects or changes a choice has had its say
  (for example one that drops a file too large), and when the app sets the model. An empty model clears the input. A
  model the app sets is written into the input through a `DataTransfer`, the one way a page can set an input's files,
  so the files a form submits are the model's (only its first on a single input). Where the DOM has no `DataTransfer`
  (some test DOMs), a model with files that the app sets is not written into the input, and nothing throws.
- `accept` only guides the picker: a user can still choose another type, and a file's `type` and name come from the
  user's system. Check each file's type and size where it matters, and again on the server.
- A form's `reset` clears the input but not its model, since the input gets no event for it, and a required input
  then reports a missing value while the model still holds files: clear the model in the form's `reset` handler.
- Give the input a name: inside a field the field's `label` names it (`for`), and outside one, an `aria-label`.
- Inside a field, the input takes the field's id and description, its `required` flag and its state. A required
  input is satisfied by any one file.
- Tabler's palette: in the light theme the invalid and valid colours of the field's feedback fall under WCAG AA on the
  default body background, as the [form field's](./form-field.md) page says. The dark theme passes.
