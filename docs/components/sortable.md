---
title: Sortable
since: '@tabler/core 1.6.0'
---

# Sortable

Import `TSortable` from `tabler-vue`. It renders a list whose items can be dragged into a new order, through
Tabler's own Sortable widget and [SortableJS](https://sortablejs.github.io/Sortable/). It is one of the
[Tabler widgets](../guide/widgets.md).

Install SortableJS beside tabler-vue; it is an optional peer that only this component needs:

```sh
pnpm add sortablejs
```

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { TSortable } from 'tabler-vue'

const tasks = ref([
  { id: 1, name: 'Write' },
  { id: 2, name: 'Review' },
  { id: 3, name: 'Ship' },
])
</script>

<template>
  <TSortable v-model="tasks" label="Tasks" tag="ul" variant="list-group">
    <template #item="{ item }">{{ item.name }}</template>
  </TSortable>
</template>
```

## Props

| Prop         | Type                      | Default   | Meaning                                                                                |
| ------------ | ------------------------- | --------- | -------------------------------------------------------------------------------------- |
| `modelValue` | `readonly T[]`            | —         | The items, in their order (`v-model`). A drag or a keyboard move emits the new one.    |
| `label`      | `string`                  | —         | The list's accessible name.                                                            |
| `itemKey`    | `string`                  | `'id'`    | The property that tells items apart. An item that is not an object is its own key.     |
| `tag`        | `'div' \| 'ul' \| 'ol'`   | `'div'`   | The list's element. Items are `<li>` in a `ul` or `ol`, else `<div>`s with list roles. |
| `variant`    | `'plain' \| 'list-group'` | `'plain'` | `list-group` gives the list and its items Tabler's list group classes.                 |
| `handle`     | `string`                  | —         | A selector inside each item that starts a drag. Without one the whole item does.       |
| `animation`  | `number`                  | `150`     | How long the other items slide aside, in milliseconds.                                 |
| `disabled`   | `boolean`                 | `false`   | Turns dragging and keyboard moves off.                                                 |

Other attributes go on the list, except `data-sortable` and names starting with `data-bs` or `data-tblr`, which are dropped
(below).

## Slots

| Slot   | Scope             | Content          |
| ------ | ----------------- | ---------------- |
| `item` | `{ item, index }` | One item's body. |

## Events

| Event               | Payload                        | When                                                         |
| ------------------- | ------------------------------ | ------------------------------------------------------------ |
| `update:modelValue` | `T[]`                          | An item moved: the items in their new order.                 |
| `sort`              | `{ from: number; to: number }` | An item moved from one index to another.                     |
| `load-error`        | `unknown`                      | The widget failed to start ([widgets](../guide/widgets.md)). |

## Behaviour and accessibility

- The component never reorders your array itself: it emits the new order, and the list follows once `v-model` (or
  your own `update:modelValue` handler) stores it. SortableJS moves the dragged element while you drag; on the drop
  the component puts it back and lets Vue render the new order, so Vue's view of the list stays right.
- Keys must be unique and stable, as for any `v-for`: give each item an `id`, or name another property with
  `item-key`.
- SortableJS has no keyboard support, so the component adds it: with the focus in an item, **Alt+Up** and
  **Alt+Down** move that item one place. The focus stays on it, and a hidden status says where it went
  ("Moved to position 2 of 3"). Without a `handle`, each item is in the tab order so the keys can reach it. With a
  `handle`, make the handle a button so that it takes the focus.
- Items drag within one list only. Each list has a SortableJS group of its own that neither gives nor takes, so no
  other SortableJS list on the page can take an item out of it or drop one in.
- With the reduced-motion setting on, items do not slide (`animation` is 0).
- While you drag, SortableJS sets `sortable-ghost` and `sortable-chosen` on the item being moved (and
  `sortable-drag` on the dragged image), which Tabler's CSS styles.
- A drag ends where the item is let go: a drag cancelled with Escape or dropped outside the list still keeps the place
  the item had reached, as SortableJS does.
- The server and the first render show the list in its order. Dragging works once the widget has loaded; until then,
  and if it fails to start (for example when `sortablejs` is not installed), items cannot be dragged. The keys work
  from the first render, since they need no widget.
- The keys are Alt alone with an arrow, and never a key in a form control or editable text inside an item (Alt+Down
  opens a select). In a list inside another list's item, a key from an inner item never moves the outer one, at the inner
  list's edges and while it is disabled too.

## The SortableJS global

Tabler's Sortable reads SortableJS only from `window.Sortable`. When a `TSortable` first mounts, the component imports
SortableJS and sets `window.Sortable` to it when that name holds nothing, or an element of the page whose `id` or
`name` is `Sortable`. Anything else there is the page's own copy, which is used; if it is not SortableJS, the
list can stay inert or fail to start with `load-error`.

## Markup on your page

When the widget's chunk loads, Tabler's code also starts SortableJS on any element on the page that matches
`[data-sortable]`, reading its options from that attribute's JSON, as its own pages do
([widgets](../guide/widgets.md#markup-on-your-page-that-a-widget-picks-up)).
