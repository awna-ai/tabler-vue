---
title: OTP input
since: '@tabler/core 1.6.0'
---

# OTP input

Import `TOtpInput` from `tabler-vue`. It is a one-time-code field drawn as one cell per character, through Tabler's
own OTP input widget. It is one of the [Tabler widgets](../guide/widgets.md).

```vue
<script setup lang="ts">
import { shallowRef } from 'vue'
import { TFormField, TOtpInput } from 'tabler-vue'

const code = shallowRef('')
</script>

<template>
  <TFormField label="Verification code" hint="We sent a code to your phone.">
    <TOtpInput v-model="code" :groups="[3, 3]" @complete="(value) => verify(value)" />
  </TFormField>
</template>
```

## Props

| Prop           | Type                                     | Default                   | Meaning                                                                                               |
| -------------- | ---------------------------------------- | ------------------------- | ----------------------------------------------------------------------------------------------------- |
| `v-model`      | `string`                                 | —                         | The code, as one string across the cells.                                                             |
| `length`       | `number`                                 | the groups' sum, else `6` | How many cells. A whole number from 1 to 32; anything else falls back, and more than 32 is cut to 32. |
| `groups`       | `number[]`                               | —                         | Splits the cells into groups of these sizes, with `separator` between them.                           |
| `separator`    | `string`                                 | `'·'`                     | The mark between groups. It is drawn, never read out.                                                 |
| `mask`         | `boolean`                                | `false`                   | Shows a dot in each filled cell instead of its character.                                             |
| `type`         | `'numeric' \| 'alphanumeric' \| 'alpha'` | `'numeric'`               | Which characters the code takes. Anything else is dropped as it is typed, pasted or set.              |
| `size`         | `'sm' \| 'md' \| 'lg'`                   | `'md'`                    | The cell size.                                                                                        |
| `connected`    | `boolean`                                | `false`                   | Draws the cells joined, with no gap.                                                                  |
| `autocomplete` | `string`                                 | `'one-time-code'`         | The input's `autocomplete`, which lets a phone offer a code from a text message.                      |
| `readonly`     | `boolean`                                | `false`                   | The code shows but cannot be changed.                                                                 |
| `disabled`     | `boolean`                                | `false`                   | The field is disabled.                                                                                |
| `invalid`      | `boolean`                                | `false`                   | Marks the cells invalid; a `TFormField`'s `invalid` does the same.                                    |
| `valid`        | `boolean`                                | `false`                   | Marks the cells valid. Invalid wins.                                                                  |

Inside a [`TFormField`](./form-field.md) the input takes the field's id, its `feedback` and `hint` as its
description, and its `required` flag, as a [`TInput`](./input.md) does. `class` and `style` go on the `.otp` element;
every other attribute (`name`, `aria-label`, `autofocus`) goes on the input, except `data-bs-*` and `data-tblr-*`
attributes, which are dropped because Tabler reads them, and `type`, `maxlength`, `inputmode` and `pattern`, which
the component sets. Bind the code with `v-model`, never `value`: a `value` attribute is rendered into server HTML.
Outside a field, give it an `aria-label`.

## Events

| Event               | Payload   | When                                                                                                                                                                                                                     |
| ------------------- | --------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `update:modelValue` | `string`  | The code changed: typed, pasted, deleted, or cleaned of characters the type does not take.                                                                                                                               |
| `complete`          | `string`  | The code became full while the widget runs: typed, pasted, or set by the parent. A code already full when the widget starts, or cut to full by new options, fires none. It fires again only after the code was not full. |
| `load-error`        | `unknown` | The widget failed to start ([widgets](../guide/widgets.md)).                                                                                                                                                             |

## Behaviour and accessibility

- The control is one real text input that Tabler lays over the cells, so screen readers, password managers and a
  phone's code autofill see an ordinary field. The cells are drawn for the eye only (`aria-hidden`).
- Typing overwrites the cell at the caret and moves to the next. Backspace clears the selected cell, or else the one
  before the caret, and Delete the one at the caret; the arrow keys move between cells.
- A paste fills the cells from the caret, dropping spaces, dashes and anything else the type does not take, so
  `123-456` pastes as `123456`.
- A model set by the parent is cleaned the same way, and the model then takes the cleaned code.
- The code is written into the input only in the browser, never into server-rendered HTML.
- `mask` hides the characters on screen only; the input is still a text field.
- While an input method composes text, the cells show it, and the model takes it when the composition ends.
- Until the widget has loaded, and if it fails to load, the input is a plain text field: no cells, no cleaning, no
  `complete` and no `mask`. The model still follows what is typed.

The widget starts on `[data-bs-toggle="otp"]` and `[data-tblr-toggle="otp"]` elements already on the page when its
chunk first loads ([markup on your page that a widget picks up](../guide/widgets.md#markup-on-your-page-that-a-widget-picks-up)).
