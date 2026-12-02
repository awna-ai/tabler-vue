---
title: Input group
since: '@tabler/core 1.6.0'
---

# Input group

Import `TInputGroup` and `TInputGroupText` from `tabler-vue`. `TInputGroup` is Tabler's input group (`input-group`):
text, an icon or a button placed before or after one form control. Put the control, a [`TInput`](./input.md) or a
[`TSelect`](./select.md), in its default slot. Inside a [`TFormField`](./form-field.md) the control takes the field's
id, label, description, `required` and validation state, as it does outside a group.

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { TButton, TFormField, TInput, TInputGroup, TInputGroupText } from 'tabler-vue'

const user = ref('')
const site = ref('tabler')
const query = ref('')
</script>

<template>
  <TFormField label="Username" feedback="That name is taken." :invalid="user === 'admin'">
    <TInputGroup prepend="@">
      <TInput v-model="user" />
    </TInputGroup>
  </TFormField>

  <TFormField label="Site">
    <TInputGroup prepend="https://" append=".io" flat>
      <TInput v-model="site" class="ps-0" />
    </TInputGroup>
  </TFormField>

  <TInputGroup size="sm">
    <template #prepend>
      <TInputGroupText
        ><svg aria-hidden="true" width="16" height="16"><!-- an icon --></svg></TInputGroupText
      >
    </template>
    <TInput v-model="query" aria-label="Search" />
    <template #append>
      <TButton>Go</TButton>
    </template>
  </TInputGroup>
</template>
```

## Props

| Prop      | Type                   | Default | Meaning                                                                                                    |
| --------- | ---------------------- | ------- | ---------------------------------------------------------------------------------------------------------- |
| `prepend` | `string`               | —       | Text before the control, in an `input-group-text`. The `prepend` slot replaces it.                         |
| `append`  | `string`               | —       | Text after the control, in an `input-group-text`. The `append` slot replaces it.                           |
| `flat`    | `boolean`              | `false` | Tabler's flat group (`input-group-flat`): the text sits inside the control's border. For a `form-control`. |
| `size`    | `'sm' \| 'md' \| 'lg'` | `'md'`  | `input-group-sm` or `input-group-lg`, which size the control, the text and buttons in the group.           |

## Slots

| Slot      | Holds                                                                                             |
| --------- | ------------------------------------------------------------------------------------------------- |
| `default` | The one control: a `TInput`, a `TSelect`, or your own element with Tabler's `form-control` class. |
| `prepend` | What goes before the control, placed straight in the group: a `TButton`, or a `TInputGroupText`.  |
| `append`  | What goes after the control, the same way.                                                        |

`TInputGroupText` is a `span.input-group-text` with a default slot, for an icon, a link or rich text beside the
control; its attributes go on the span. Other attributes of `TInputGroup`, `class` included, go on the group's root.
Size the group, not the control: the group's size reaches the control, its text and its buttons.

## Behaviour and accessibility

- The group adds no role and no keys: focus moves through a prepended button, the control and an appended button in
  order, and the control keeps its own `v-model` and keys.
- The text beside a control is not part of its name. Name the control with the field's `label` (or an `aria-label`
  outside a field); when the text carries meaning the label does not (a unit, a currency), say it in the label or the
  field's `hint`, which the control is described by.
- An icon in a `TInputGroupText` is decoration: give it `aria-hidden="true"`. A link or button in one needs its own
  accessible name.
- The field's feedback and hint follow the group, not inside it, so the group needs Bootstrap's `has-validation`
  class only if you put feedback inside it yourself; `TInputGroup` does not add it.
- A flat group borders its text in the control's state colour: Tabler reads it from the control's `is-invalid` or
  `is-valid` class. Tabler's rules for the control's side of the merged border and for the state colour target only
  `form-control`, so use `flat` with a `TInput` (or your own `form-control`): a `TSelect` in a flat group keeps its
  own border and no state colour, while its text still loses its inner border.
- Tabler's palette: in the light theme the invalid and valid colours of the field's feedback fall under WCAG AA on the
  default body background, as the [form field's](./form-field.md) page says. The dark theme passes. On
  `@tabler/core` 1.6.0 the dark group text is gray-500 on its surface, 3.78:1 (`#737373` on `#171717`), under AA;
  1.7.5 uses the secondary text colour, which passes.
