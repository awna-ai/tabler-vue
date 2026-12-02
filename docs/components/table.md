---
title: Table
since: '@tabler/core 1.6.0'
---

# Table

`TTable` renders text cells, sort controls and async states using Tabler's peer stylesheet. Import `TTable`, `TableColumn` and `TableSort` from `tabler-vue`.

## Props

| Prop            | Type                     | Default             | Meaning                                                                                                 |
| --------------- | ------------------------ | ------------------- | ------------------------------------------------------------------------------------------------------- |
| `columns`       | `readonly TableColumn[]` | Required            | Column order, labels and presentation.                                                                  |
| `rows`          | `readonly object[]`      | Required            | Rows in the caller's display order.                                                                     |
| `rowKey`        | `string`                 | `'id'`              | A string or number property used as the row key; otherwise the index is used. Keys must be unique.      |
| `state`         | `AsyncState`             | `'ready'`           | Loading, empty, error or ready. Ready with no rows becomes empty.                                       |
| `error`         | `string`                 | Locale `loadFailed` | Error text.                                                                                             |
| `retrying`      | `boolean`                | `false`             | Shows the retry spinner and prevents retry events.                                                      |
| `keepContent`   | `boolean`                | `false`             | Keeps rows below an error. Loading and empty always hide rows.                                          |
| `emptyTitle`    | `string`                 | Locale `noResults`  | Empty block title.                                                                                      |
| `emptyText`     | `string`                 | —                   | Optional empty block subtitle.                                                                          |
| `responsive`    | `boolean`                | `false`             | Wraps the table in a horizontal scroll container.                                                       |
| `stickyHeader`  | `boolean`                | `false`             | Applies `sticky-top`, an inline opaque `--tblr-bg-surface` background and `z-index: 100` to the header. |
| `card`          | `boolean`                | `false`             | Uses card, header, footer and table styling.                                                            |
| `clickableRows` | `boolean`                | `false`             | Adds hover styling, row tab stops and row activation.                                                   |

The rows may be any object type; cells and `rowKey` read the row's own properties only (not getters on a prototype). The table is not virtualized: render a page of rows and use [TPagination](./pagination.md).

Attributes fall through to the root `div`. Without `card`, the root has no built-in class.

## Column type

```ts
export interface TableColumn {
  key: string
  label: string
  sortable?: boolean
  align?: 'start' | 'end'
  width?: number
  hideLabel?: boolean
}
```

Column keys must be unique. `align: 'end'` aligns both header and cells. `width` is a pixel width on the header, accepted only when finite and greater than zero. `hideLabel` visually hides the default label while retaining its accessible text. Header slots replace the default label either way.

## Model

`v-model:sort` uses `TableSort | null` and defaults to `null`. `TableSort` is `{ key: string; dir: 'asc' | 'desc' }`. Clicking a sortable column cycles ascending → descending → off. Clicking another sortable column starts it ascending. Without a binding, the controls still cycle using local state.

**TTable never reorders rows.** The caller sorts on the client or server using the model. A client example follows below.

## Events

| Event       | Payload                                                   | Meaning                                                |
| ----------- | --------------------------------------------------------- | ------------------------------------------------------ |
| `row-click` | `(row: Readonly<Record<string, unknown>>, index: number)` | Requests row activation when `clickableRows` is set.   |
| `retry`     | None                                                      | Requests another attempt; suppressed while `retrying`. |

## Slots

| Slot           | Scope                                                                       | Meaning                                                                |
| -------------- | --------------------------------------------------------------------------- | ---------------------------------------------------------------------- |
| `toolbar`      | —                                                                           | Before the table; in `card-header` with `card`, otherwise `mb-3`.      |
| `header-<key>` | `{ column: TableColumn }`                                                   | Replaces the column label inside its sort button, if sortable.         |
| `cell-<key>`   | `{ row: Readonly<Record<string, unknown>>, value: unknown, index: number }` | Replaces the cell text.                                                |
| `empty`        | —                                                                           | Replaces the entire async empty block.                                 |
| `empty-action` | —                                                                           | Actions inside the default empty block.                                |
| `illustration` | —                                                                           | An illustration supplied by the caller inside the default empty block. |
| `footer`       | —                                                                           | After the table; in `card-footer` with `card`, otherwise `mt-3`.       |

The last three async slots retain [TAsyncState](./async-state.md)'s defaults when absent. The library supplies no illustration assets.

## Basic table

```vue
<script setup lang="ts">
import { TTable, type TableColumn } from 'tabler-vue'

const columns: TableColumn[] = [
  { key: 'name', label: 'Fruit' },
  { key: 'amount', label: 'Amount', align: 'end', width: 120 },
]
const rows = [
  { id: 'pear', name: 'Pear', amount: 2 },
  { id: 'apple', name: 'Apple', amount: 4 },
]
</script>

<template>
  <TTable :columns="columns" :rows="rows" />
</template>
```

Values render as text: `null` and `undefined` become empty strings, and other values use `String(value)`. Only own properties are read, so an inherited `constructor` or `toString` becomes an empty cell. Cell slots receive the same guarded value.

## Client-side sorting

```vue
<script setup lang="ts">
import { computed, ref } from 'vue'
import { TTable, type TableColumn, type TableSort } from 'tabler-vue'

const columns: TableColumn[] = [{ key: 'name', label: 'Fruit', sortable: true }]
const rows = [
  { id: 'pear', name: 'Pear' },
  { id: 'apple', name: 'Apple' },
]
const sort = ref<TableSort | null>(null)
const sortedRows = computed(() => {
  const current = sort.value
  if (!current || current.key !== 'name') return rows
  return [...rows].sort((a, b) => a.name.localeCompare(b.name) * (current.dir === 'asc' ? 1 : -1))
})
</script>

<template>
  <TTable v-model:sort="sort" :columns="columns" :rows="sortedRows" />
</template>
```

## Card with actions and pagination

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { TTable, TRowActions, TPagination, type TableColumn } from 'tabler-vue'

const columns: TableColumn[] = [
  { key: 'name', label: 'Fruit' },
  { key: 'actions', label: 'Actions', align: 'end', hideLabel: true },
]
const rows = [{ id: 'pear', name: 'Pear' }]
const actions = [{ key: 'copy', label: 'Copy' }]
const page = ref(1)
const pageSize = ref(20)
function act(key: string, id: unknown) {
  console.log(key, id)
}
</script>

<template>
  <TTable :columns="columns" :rows="rows" card responsive>
    <template #toolbar><h2 class="card-title">Fruit</h2></template>
    <template #cell-actions="{ row }">
      <TRowActions label="Fruit actions" :items="actions" @select="act($event, row.id)" />
    </template>
    <template #footer>
      <TPagination v-model:page="page" v-model:page-size="pageSize" :total="1" />
    </template>
  </TTable>
</template>
```

`TRowActions` portals its menu outside the responsive container so it remains unclipped. The caller supplies the current page of rows.

## Loading, empty and error

```vue
<TTable :columns="columns" :rows="rows" state="loading" />
<TTable :columns="columns" :rows="[]" empty-title="No fruit" empty-text="Add fruit to begin.">
  <template #empty-action><button type="button" @click="addFruit">Add fruit</button></template>
</TTable>
<TTable
  :columns="columns"
  :rows="rows"
  state="error"
  :error="message"
  :retrying="retrying"
  keep-content
  @retry="reload"
/>
```

The first body row contains the async status, spanning all columns (or one when no columns are defined). Loading shows the skeleton and sets `aria-busy="true"` on the table. Empty shows the locale's `noResults` title by default. Error shows an alert and Retry. Only error with `keepContent` retains data rows, below the alert. Built-in strings come from the [configuration provider](../guide/config.md).

## Clickable rows

```vue
<TTable :columns="columns" :rows="rows" clickable-rows @row-click="openFruit" />
```

Each row becomes a tab stop and Enter activates the focused row. Enter with Ctrl, Meta, Alt or Shift, during IME composition, or on key repeat does not activate it. Clicking a cell activates its row. Inner controls, including links, buttons, checkboxes, editable content, interactive roles and elements with `tabindex`, own their clicks; Enter on an inner button never activates the row. Space and other keys do not emit `row-click`.

## Accessibility and scrolling

Only the sorted, sortable header has `aria-sort`, with `ascending` or `descending`; other headers omit the attribute. Sort buttons use native Enter and Space activation. Their accessible name is the label even with `hideLabel`. Custom header slots must provide an accessible name. Values render as text, including strings containing HTML.

With `responsive`, the wrapper scrolls only sideways, so the header does not stick vertically. The responsive wrapper is a tab stop so keyboard users can scroll it. Outside a card, a sticky header shows the surface colour rather than the page background. For a sticky header, leave `responsive` off and put `TTable` in your own scrolling container with `max-height` and `overflow: auto`, or let the page scroll:

```vue
<div style="max-height: 320px; overflow: auto">
  <TTable :columns="columns" :rows="rows" sticky-header />
</div>
```
