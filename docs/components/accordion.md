---
title: Accordion
since: '@tabler/core 1.6.0'
---

# Accordion

Import `TAccordion`, and the types `TAccordionItem`, `AccordionVariant` and `AccordionToggle`, from `tabler-vue`. Pass
the sections as data, and fill each panel from the `panel` slot, which receives the section it belongs to.

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { TAccordion, type TAccordionItem } from 'tabler-vue'

const open = ref<string | undefined>('shipping')
const sections: TAccordionItem[] = [
  { value: 'shipping', title: 'When does my order ship?' },
  { value: 'returns', title: 'How do I return an item?' },
  { value: 'warranty', title: 'Is there a warranty?', disabled: true },
]
</script>

<template>
  <TAccordion v-model="open" :items="sections">
    <template #panel="{ item }">
      <p v-if="item.value === 'shipping'">Within two working days.</p>
      <p v-else-if="item.value === 'returns'">Within 30 days, from your account page.</p>
    </template>
  </TAccordion>
</template>
```

## Props

| Prop       | Type                              | Default     | Meaning                                                                                         |
| ---------- | --------------------------------- | ----------- | ----------------------------------------------------------------------------------------------- |
| `items`    | `readonly TAccordionItem[]`       | —           | The sections, in order. Each `value` must be unique among them.                                 |
| `v-model`  | `string \| string[] \| undefined` | —           | The open section's `value`, or with `multiple` the list of open sections' values.               |
| `multiple` | `boolean`                         | `false`     | Lets any number of sections be open at once. Without it, opening one closes the open one.       |
| `variant`  | `'flush' \| 'tabs' \| undefined`  | —           | Tabler's flush style (`accordion-flush`, no outer border) or separated tabs (`accordion-tabs`). |
| `inverted` | `boolean`                         | `false`     | Moves the toggle indicator to the start of each header (`accordion-inverted`).                  |
| `toggle`   | `'chevron' \| 'plus'`             | `'chevron'` | The indicator: a chevron that turns over, or a plus that turns into a close mark.               |
| `level`    | `2 \| 3 \| 4 \| 5 \| 6`           | `2`         | The heading level of each section header, to fit the page's outline.                            |

`TAccordionItem` has `value` and `title` (strings) and an optional `disabled`.

## Slots

| Slot    | Props            | Replaces                                                             |
| ------- | ---------------- | -------------------------------------------------------------------- |
| `title` | `{ item, open }` | A header's title text, for a badge or other markup beside it.        |
| `icon`  | `{ item, open }` | Adds an icon before each title, in Tabler's `accordion-button-icon`. |
| `panel` | `{ item, open }` | A section's content, inside its `accordion-body`.                    |

## The open sections

- A press, Enter or Space on a header opens or closes its section and writes the change to `v-model`. A change your app
  makes to `v-model` opens or closes those sections.
- Without `multiple`, the model is one `value` or `undefined`: pressing the open section closes it, and every section
  can be closed. A list given there is read as its first value. With `multiple`, the model is a list; a lone string is
  read as a one-item list.
- A value no section has opens nothing and is not written back on its own. With `multiple`, the next press writes the
  list with that value still in it.
- A press asks for the change through `v-model`; until the model changes, the sections stay as they are.

## Behaviour and accessibility

- The accordion follows the WAI-ARIA accordion pattern through Reka UI's Accordion: each header is a heading that holds
  a button with `aria-expanded`, linked to its panel (a `region`) by `aria-controls` and `aria-labelledby`.
- The up and down arrow keys move between the headers, Home and End go to the first and last, and disabled headers are
  skipped.
- A disabled section's header is a disabled button, so a press does nothing.
- Every section's content stays in the page while closed, hidden, as Bootstrap's does.
- Sections open and close with Bootstrap's collapse (see [Collapse](./collapse)): Tabler's height transition, removed
  under `prefers-reduced-motion`.
- The indicator icons are hidden from assistive technology.
