---
title: Autosize
since: '@tabler/core 1.6.0'
---

# Autosize

Import the `vAutosize` directive from `tabler-vue`. It makes a textarea grow with its content and shrink back when
text is removed, through Tabler's own autosize widget. It is one of the [Tabler widgets](../guide/widgets.md).

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { TFormField, TTextarea, vAutosize } from 'tabler-vue'

const notes = ref('')
</script>

<template>
  <TFormField label="Notes">
    <TTextarea v-model="notes" v-autosize :rows="2" />
  </TFormField>
</template>
```

It works the same on a plain `<textarea>`.

## Value

| Value           | Meaning                                                                               |
| --------------- | ------------------------------------------------------------------------------------- |
| none, or `true` | The textarea grows and shrinks with its content. Any value but `false` does the same. |
| `false`         | The textarea is left alone; turn it on later.                                         |

## Events

| Event        | `event.detail` | When                                                         |
| ------------ | -------------- | ------------------------------------------------------------ |
| `load-error` | `unknown`      | The widget failed to start ([widgets](../guide/widgets.md)). |

A directive cannot emit, so `load-error` is a DOM event on the textarea: listen with
`@load-error="(event) => report(event.detail)"`. It does not bubble.

## Behaviour and accessibility

- The textarea's `rows` sets its starting height. Its height then follows its content as the user types, and also
  when the app sets the value (on the next render). A CSS `max-height` caps the growth; past it the textarea
  scrolls again.
- The textarea gets `resize: none`, since its height follows the content, and its height is measured again when its
  width changes (a resized window, a sidebar that collapses).
- A textarea that is hidden when it starts (in a closed tab or dialog) takes its height once it is shown.
- Turning it off with `false`, or unmounting, puts back the inline `style` attribute the textarea had when it was
  turned on, replacing any inline style set since: a `v-show` or a `:style` on the same textarea that changed in
  between is undone, and Vue does not set it again. To switch autosize on and off on such a textarea, remount it
  instead (give it a new `key`).
- It is still a textarea: its label, keyboard use and screen reader output are unchanged.
