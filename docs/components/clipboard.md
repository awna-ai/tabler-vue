---
title: Clipboard
since: '@tabler/core 1.6.0'
---

# Clipboard

Import `TClipboard` from `tabler-vue`. It is a button that copies a text to the clipboard through Tabler's own
clipboard widget, then shows a copied word for a moment. It is one of the [Tabler widgets](../guide/widgets.md).

```vue
<script setup lang="ts">
import { TClipboard } from 'tabler-vue'
</script>

<template>
  <code>npm install tabler-vue</code>
  <TClipboard text="npm install tabler-vue" color="primary" variant="outline" size="sm" />
</template>
```

## Props

| Prop      | Type                              | Default   | Meaning                                                                             |
| --------- | --------------------------------- | --------- | ----------------------------------------------------------------------------------- |
| `text`    | `string`                          | —         | The text a press copies, exactly as given. An empty text copies nothing.            |
| `delay`   | `number`                          | `2000`    | How long the copied word shows, in milliseconds. `0` keeps it until `text` changes. |
| `color`   | `TablerColor`                     | —         | The button colour, as [`TButton`](./button.md)'s. Without it, a plain `btn`.        |
| `variant` | `'solid' \| 'outline' \| 'ghost'` | `'solid'` | The button style, with `color`.                                                     |
| `size`    | `'sm' \| 'md' \| 'lg'`            | —         | The button size.                                                                    |

Other attributes go on the `<button>`.

## Slots

| Slot      | Content                                                   |
| --------- | --------------------------------------------------------- |
| `default` | The button's label. Default: the locale's `copy`, "Copy". |
| `copied`  | The word shown once copied. Default: `copied`, "Copied".  |

## Events

| Event        | Payload   | When                                                                  |
| ------------ | --------- | --------------------------------------------------------------------- |
| `copied`     | —         | The text was written to the clipboard.                                |
| `copy-error` | —         | The copy failed: an empty text, no clipboard, or the browser refused. |
| `load-error` | `unknown` | The widget failed to start ([widgets](../guide/widgets.md)).          |

## Behaviour and accessibility

- A press (a click, Enter or Space) copies the text and swaps the label for the copied word, which sits in a
  `role="status"` element so a screen reader announces it. After `delay` the label comes back.
- A new `text` or `delay` ends the copied state at once; the next press copies the new text.
- If the component unmounts, or gets a new `text` or `delay`, while the browser is still writing (for example behind a permission
  prompt), the write still finishes, but the component emits neither `copied` nor `copy-error` for it.
- What is copied is always `text`: a `data-bs-target` or `data-bs-text` attribute on the component does not change it.
- Browsers give the clipboard to secure pages only (`https`, or `localhost`): on plain `http` every press emits
  `copy-error`. A browser may also ask the user first, or refuse.
- The text is written as plain text. Copying is something the user asked for, but it still puts the text on their
  clipboard: never copy a secret the user did not choose to copy.
- For an icon-only button, put the icon in the default slot with a visually hidden word, so the button keeps a name.
