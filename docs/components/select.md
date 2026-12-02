---
title: Select
since: '@tabler/core 1.6.0'
---

# Select

Import `TSelect`, and the type `TSelectOption`, from `tabler-vue`. It is Tabler's native select (`form-select`); its
`v-model` is the chosen option's value. Give it an `options` list, or put your own `<option>`s in its default slot.
Inside a [`TFormField`](./form-field.md) it takes the field's id, label, description, `required` and validation state.

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { TFormField, TSelect, type TSelectOption } from 'tabler-vue'

const fruit = ref<string>()
const letter = ref('apple')
const fruits: TSelectOption[] = [
  { value: 'apple', label: 'Apple' },
  { value: 'pear', label: 'Pear', disabled: true },
  { value: 'plum', label: 'Plum' },
]
</script>

<template>
  <TFormField label="Fruit" feedback="Pick a fruit." :invalid="!fruit" required>
    <TSelect v-model="fruit" :options="fruits" placeholder="Pick a fruit" />
  </TFormField>

  <TSelect v-model="letter" aria-label="Fruit" size="sm">
    <option value="apple">Apple</option>
    <optgroup label="Stone fruit">
      <option value="plum">Plum</option>
    </optgroup>
  </TSelect>
</template>
```

## Props

| Prop          | Type                       | Default | Meaning                                                                                              |
| ------------- | -------------------------- | ------- | ---------------------------------------------------------------------------------------------------- |
| `v-model`     | `string \| undefined`      | —       | The chosen option's value. A value no option has chooses none; an empty one chooses the placeholder. |
| `options`     | `readonly TSelectOption[]` | —       | One `<option>` per entry. Without it, the default slot holds the options.                            |
| `placeholder` | `string`                   | —       | A first option with the value `""`, chosen while the model is empty. Choosing it writes `""`.        |
| `size`        | `'sm' \| 'md' \| 'lg'`     | `'md'`  | `form-select-sm` or `form-select-lg`.                                                                |
| `disabled`    | `boolean`                  | `false` | Disables the select.                                                                                 |
| `invalid`     | `boolean`                  | `false` | Marks the select invalid (`is-invalid`, `aria-invalid`), as well as the field's state.               |
| `valid`       | `boolean`                  | `false` | Marks the select valid (`is-valid`). An invalid state, its own or the field's, wins.                 |

A `TSelectOption` is `{ value: string, label: string, disabled?: boolean }`. Each option's `value` must be unique,
and with a placeholder none may be `""`, the placeholder's own value. Other attributes, `class`, `name` and
`aria-label` included, go on the `<select>`. `TSelect` chooses one option: a `multiple` attribute is not supported.

## Behaviour and accessibility

- The select is native, so the browser's own keys, its option list and its form value apply. A press or a key that
  chooses an option writes the model.
- The select shows its model: after each render, after its options change (added, removed or patched in place, by a
  child component too), and after a parent that rejects or changes a choice has had its say. A model that matches no
  option, or a bound `v-model` that is `undefined` (a one-way `model-value` counts as bound), chooses none, as Vue's own `v-model` on a `<select>` does, so a
  `required` select with an empty model fails the browser's own check and submits nothing.
- With no `v-model` at all and no placeholder, the browser's own default stands until the user chooses: the last
  option marked `selected`, or the first enabled one (an option in a disabled `<optgroup>` is not). That is also what a
  native form submits. The default is worked out again whenever the options change, so disabling the option it
  shows moves it to the next enabled one, which a native select would not do.
- A form's `reset` sets the select back to its options' `selected` markup without writing the model; reset the model
  instead.
- The placeholder is not disabled, so a user can go back to it. In a `required` field, a chosen placeholder fails the
  browser's own check (`valueMissing`), as a native placeholder option does.
- On the server, the `options` list marks the chosen option `selected`. Slotted options are chosen once the select
  mounts in the browser, and so is a model that matches no option: until then the server's markup shows the
  browser's default.
- Give a select a name: inside a field the field's `label` names it (`for`), and outside one, an `aria-label`.
- Tabler's palette: in the light theme the invalid and valid colours of the field's feedback fall under WCAG AA on the
  default body background, as the [form field's](./form-field.md) page says. The dark theme passes.
