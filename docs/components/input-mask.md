---
title: Input mask
since: '@tabler/core 1.6.0'
---

# Input mask

Import the `vInputMask` directive from `tabler-vue`. It formats what is typed into an input as a pattern, a phone
number or a date, through Tabler's own input-mask widget and [IMask](https://imask.js.org). It is one of the
[Tabler widgets](../guide/widgets.md).

IMask is an optional peer: install it next to tabler-vue when you use the directive (`pnpm add imask`).

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { TFormField, TInput, vInputMask } from 'tabler-vue'

const phone = ref('')
</script>

<template>
  <TFormField label="Phone">
    <TInput v-model="phone" v-input-mask="'(000) 000-0000'" placeholder="(000) 000-0000" />
  </TFormField>
</template>
```

It works the same on a plain `<input>`.

## Value

| Value                        | Meaning                                                                                                                                                                                       |
| ---------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| a pattern string             | What is typed is formatted as the pattern: `0` is a digit, `a` a letter, `*` any character; most others are fixed (IMask's [pattern syntax](https://imask.js.org/guide.html#masked-pattern)). |
| `{ mask, lazy, ...options }` | IMask's [options](https://imask.js.org/guide.html), with the `mask` they apply. `lazy: false` shows the pattern before anything is typed.                                                     |
| `''`, `false` or `null`      | The input is left alone; turn it on later.                                                                                                                                                    |

The input's `v-model` holds the value the input shows, fixed characters included: `(555) 123-4567`, not `5551234567`.
A value the app sets is formatted on the next render, and `v-model` then holds the formatted value; so does what an
undo, a redo or IMask's commit on blur writes. With `lazy: false`, an empty input shows the pattern's placeholders
(`(___) ___-____`), and so does its `v-model`.

Use `v-model`, not `v-model.lazy`: the directive tells the model through `input` events, and a lazy model reads only
`change`, so a value the mask formats when it starts, when the app sets one or on blur does not reach it. When the
mask rewrites what was typed, the input gets a second `input` event (a plain `Event`, not an `InputEvent`) carrying
the shown value; an `@input` listener of the app sees both.

The directive's value is the only source of options: the input's `data-mask`, `data-mask-visible` and
`data-bs*` or `data-tblr*` attributes are not read, and the directive removes `data-mask` and `data-mask-visible` from it when it
mounts, so Tabler's page scan never starts a second mask there. An equal new options object keeps the mask; a changed one restarts it. A function, a `RegExp` or
a `Date` in the options compares by identity, so keep such values stable ([widgets](../guide/widgets.md)).

## Events

| Event        | `event.detail` | When                                                         |
| ------------ | -------------- | ------------------------------------------------------------ |
| `load-error` | `unknown`      | The widget failed to start ([widgets](../guide/widgets.md)). |

A directive cannot emit, so `load-error` is a DOM event on the input: listen with
`@load-error="(event) => report(event.detail)"`. It does not bubble.

## Behaviour and accessibility

- A key the pattern refuses (a letter where it wants a digit, or anything past its end) is not entered. An edit
  inside the value keeps the caret where it was.
- It is still an input: its label, keyboard use and screen reader output are unchanged. Say the expected format in its
  label, hint or placeholder, since a screen reader does not announce the pattern.
- The widget sets `window.IMask` when it first loads, as Tabler's widget needs. A page's own IMask already there is
  kept and used.
- On load, Tabler's widget also starts on any element of the page that carries `data-mask`
  ([widgets](../guide/widgets.md)).
