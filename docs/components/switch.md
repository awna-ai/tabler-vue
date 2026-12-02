---
title: Switch
since: '@tabler/core 1.6.0'
---

# Switch

Import `TSwitch` from `tabler-vue`. It is Tabler's switch (`form-check form-switch`): a checkbox with the `switch`
role and a boolean `v-model`. Inside a [`TFormField`](./form-field.md) it takes the field's id, description,
`required` and validation state.

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { TSwitch } from 'tabler-vue'

const notify = ref(true)
</script>

<template>
  <TSwitch v-model="notify" label="Email notifications" description="A summary once a day." />
</template>
```

## Props

| Prop          | Type                   | Default | Meaning                                                                                |
| ------------- | ---------------------- | ------- | -------------------------------------------------------------------------------------- |
| `v-model`     | `boolean \| undefined` | —       | Whether the switch is on. With none it is off.                                         |
| `label`       | `string`               | —       | The switch's text.                                                                     |
| `description` | `string`               | —       | Smaller text under its label (`form-check-description`).                               |
| `inline`      | `boolean`              | `false` | Lays switches out in a row (`form-check-inline`).                                      |
| `name`        | `string`               | —       | The checkbox's `name`, for a native form.                                              |
| `disabled`    | `boolean`              | `false` | A disabled switch.                                                                     |
| `invalid`     | `boolean`              | `false` | Marks the switch invalid (`is-invalid`, `aria-invalid`), as well as the field's state. |
| `valid`       | `boolean`              | `false` | Marks the switch valid (`is-valid`). An invalid state, its own or the field's, wins.   |

## Slots

| Slot      | Holds                                     |
| --------- | ----------------------------------------- |
| `default` | The label's content, in place of `label`. |

`class` and `style` go on the root `label`; every other attribute (`aria-label`, `value`, an `id`) goes on the
`input`. An `id` or `aria-describedby` you set replaces the field's.

## Behaviour and accessibility

- The input is a native checkbox with `role="switch"`, so a screen reader reads it as on or off. A press anywhere on
  the label, or Space on the focused switch, toggles it. A change your app makes to `v-model` shows in the switch,
  and a parent that rejects or changes a press leaves it as its model says.
- Inside a required field the switch gets a native `required`, which means it must be on to submit a native form,
  and its label gets Tabler's asterisk (`form-check-label required`).
- A `description` sits inside the label, as in Tabler's markup, so a screen reader reads it as part of the switch's
  name.
- With no `label` and no slot, give the switch an accessible name with `aria-label`.
- Tabler's palette: in the light theme the invalid label's red and the valid label's green fall under WCAG AA on the
  default body background, as the [form field's](./form-field.md) feedback does. The dark theme passes.
