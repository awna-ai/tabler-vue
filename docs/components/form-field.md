---
title: Form field
since: '@tabler/core 1.6.0'
---

# Form field

Import `TFormField` from `tabler-vue`. It wraps one form control in Tabler's field markup: a label, the control, its
validation feedback and a hint. It gives the control inside it an id, a description and the validation state, so
[`TInput`](./input.md) and [`TTextarea`](./textarea.md) need no wiring of their own.

```vue
<script setup lang="ts">
import { computed, ref } from 'vue'
import { TFormField, TInput } from 'tabler-vue'

const email = ref('')
const touched = ref(false)
const invalid = computed(() => touched.value && !email.value.includes('@'))
</script>

<template>
  <TFormField
    label="Email address"
    hint="We'll never share your email with anyone else."
    feedback="Enter an email address."
    :invalid="invalid"
    required
  >
    <TInput v-model="email" type="email" @blur="touched = true" />
  </TFormField>
</template>
```

## Props

| Prop        | Type      | Default | Meaning                                                                                           |
| ----------- | --------- | ------- | ------------------------------------------------------------------------------------------------- |
| `label`     | `string`  | —       | The label's text. With no label and no `label` slot, no label renders.                            |
| `hint`      | `string`  | —       | Help text under the control (`form-text`).                                                        |
| `feedback`  | `string`  | —       | The validation message. It shows only while the field is `invalid` or `valid`.                    |
| `invalid`   | `boolean` | `false` | Marks the control invalid (`is-invalid`, `aria-invalid`) and shows `feedback` as an error.        |
| `valid`     | `boolean` | `false` | Marks the control valid (`is-valid`) and shows `feedback` as a success. `invalid` wins.           |
| `required`  | `boolean` | `false` | Marks the label required (Tabler's red asterisk) and sets `required` on the control.              |
| `controlId` | `string`  | —       | The control's id, from your own code and with no spaces. With none, the field makes a unique one. |

Other attributes, `class` included, go on the field's root `div` (`mb-3`).

## Slots

| Slot      | Props                                           | Holds                                                |
| --------- | ----------------------------------------------- | ---------------------------------------------------- |
| `default` | `{ id, describedBy, invalid, valid, required }` | The one control. Bind the props to a native control. |
| `label`   | —                                               | The label's content, in place of `label`.            |

`TInput` and `TTextarea` read the field themselves. A native control, or another library's, takes the slot props:

```vue
<TFormField label="Plan" feedback="Pick a plan." :invalid="!plan">
  <template #default="{ id, describedBy, invalid }">
    <select :id="id" v-model="plan" class="form-select" :aria-describedby="describedBy" :aria-invalid="invalid || undefined">
      <option value="">None</option>
      <option value="yearly">Yearly</option>
    </select>
  </template>
</TFormField>
```

## Behaviour and accessibility

- The label's `for` names the control's id, so a press on the label focuses the control.
- The control is described (`aria-describedby`) by the feedback while it shows, then by the hint. An
  `aria-describedby` you set on the control replaces the field's.
- A field holds one control: two controls inside one field would share its id.
- The feedback shows whenever the field is `invalid` or `valid` and has `feedback`, wherever the control sits (it
  carries `d-block`, since Bootstrap shows it only right after an `is-invalid` or `is-valid` control).
- The hint uses `form-text`; the deprecated `form-hint` alias is never emitted.
- The feedback and its state come from the field's props only: a control's own `invalid` or `valid` marks the control
  and changes no feedback.
- Screen readers read the feedback when the control takes focus. The field adds no live region, so a message that
  appears while focus is elsewhere is read when the user comes back to the control.
- The field validates nothing itself: your app, or a validation library, sets `invalid`, `valid` and `feedback`.
- Tabler's palette: in the light theme, on the default body background, the invalid feedback's red is about 4.47:1, just
  under WCAG AA's 4.5:1 for text, and the valid feedback's green about 2.63:1. The dark theme passes. A project that
  needs AA should check its own theme.
