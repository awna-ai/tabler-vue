---
title: Password strength
since: '@tabler/core 1.6.0'
---

# Password strength

Import `TPasswordStrength` from `tabler-vue`. It is a password field with a meter under it that shows how strong the
typed password is, through Tabler's own strength widget. It is one of the [Tabler widgets](../guide/widgets.md).

```vue
<script setup lang="ts">
import { shallowRef } from 'vue'
import { TFormField, TPasswordStrength, type TPasswordStrengthLevel } from 'tabler-vue'

const password = shallowRef('')
const level = shallowRef<TPasswordStrengthLevel | null>(null)
</script>

<template>
  <TFormField label="New password" hint="At least 8 characters.">
    <TPasswordStrength v-model="password" name="password" @strength="(next) => (level = next)" />
  </TFormField>
</template>
```

## Props

| Prop        | Type                   | Default | Meaning                                                                                                                                    |
| ----------- | ---------------------- | ------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| `v-model`   | `string`               | —       | The password.                                                                                                                              |
| `minLength` | `number \| string`     | `8`     | The length a password needs before its length scores. It adds no `minlength`. A numeric string counts as its number; anything else is `8`. |
| `size`      | `'sm' \| 'md' \| 'lg'` | `'md'`  | The field size.                                                                                                                            |
| `readonly`  | `boolean`              | `false` | The field cannot be changed.                                                                                                               |
| `disabled`  | `boolean`              | `false` | The field is disabled.                                                                                                                     |
| `invalid`   | `boolean`              | `false` | Marks the field invalid; a `TFormField`'s `invalid` does the same.                                                                         |
| `valid`     | `boolean`              | `false` | Marks the field valid. Invalid wins.                                                                                                       |

Inside a [`TFormField`](./form-field.md) the field takes the field's id, its `feedback` and `hint` as its
description, and its `required` flag, as a [`TInput`](./input.md) does. `class` and `style` go on the wrapper; every
other attribute (`name`, `aria-label`, `autocomplete`, which defaults to `new-password`) goes on the input, which
always stays `type="password"`, except `data-bs-*` and `data-tblr-*` attributes, which are dropped because Tabler
reads them. Bind the password with `v-model`, never `value`: a `value` attribute is rendered into server HTML. Outside
a field, give it an `aria-label`.

## Events

| Event               | Payload                                          | When                                                                                            |
| ------------------- | ------------------------------------------------ | ----------------------------------------------------------------------------------------------- |
| `update:modelValue` | `string`                                         | The password changed.                                                                           |
| `strength`          | `'weak' \| 'fair' \| 'good' \| 'strong' \| null` | The level changed; `null` when the field empties. New options that keep the level emit nothing. |
| `load-error`        | `unknown`                                        | The widget failed to start ([widgets](../guide/widgets.md)).                                    |

## Locale

The meter's name and the four level words come from the locale ([configuration](../guide/config.md)):
`passwordStrength` ("Password strength"), `strengthWeak` ("Weak"), `strengthFair` ("Fair"), `strengthGood` ("Good")
and `strengthStrong` ("Strong").

## How it rates

Tabler's own rules score one point each for: reaching `minLength`; reaching `minLength` plus 4; reaching 16
characters; a lowercase letter; an uppercase letter; a digit; a character that is none of those; two or more such
characters. Up to 2 points is weak, up to 4 fair, up to 6 good, and more is strong. The component passes all of these rules to
Tabler itself, so no attribute on the meter changes them.

The level is a hint for the person typing, never a check: test the password your server receives against your own
rules.

## Behaviour and accessibility

- The meter is a `progressbar` named by the locale's `passwordStrength`, with the level as its value (0 to 4) and the
  level's word as its spoken value; the word also shows under the meter in a polite live region.
- A password set by the parent is rated too.
- The password stays in the field and the model. The component never logs, stores or sends it, never puts it into
  an attribute or into server-rendered HTML, and its `strength` event carries only the level.
- Until the widget has loaded, and if it fails to load, the field works and the meter stays empty.

## Contrast

Tabler colours the level word with its status colours, which fall short of the 4.5:1 that WCAG AA asks of text
(measured by axe on Tabler 1.6.0 and 1.7.5): in the light theme "Weak" is 4.46:1, "Fair" 2.04:1, "Good" 2.92:1 and
"Strong" 2.62:1 on the page background; in the dark theme "Weak" is 3.84:1, and the others pass. They are kept as Tabler
draws them. The meter's spoken value carries the same word, and the filled segments show the level too.

The widget starts on `[data-bs-strength]` and `[data-tblr-strength]` elements already on the page when its chunk first
loads ([markup on your page that a widget picks up](../guide/widgets.md#markup-on-your-page-that-a-widget-picks-up)).
Tabler then writes `data-bs-strength` on this component's own meter as the level changes. Such a page element can
also name any field on the page with `data-bs-input`, this component's field included, and rate it by its own
`data-bs-*` rules on every keystroke, drawing the result into the page: one more reason to strip `data-bs-*` and
`data-tblr-*` attributes from untrusted HTML.
