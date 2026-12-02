# Pagination

since: @tabler/core 1.6.0

`TPagination` renders a live result summary, a page size selector and numbered navigation using Tabler's peer stylesheet.

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { TPagination } from 'tabler-vue'

const page = ref(1)
const pageSize = ref(20)
</script>

<template>
  <TPagination v-model:page="page" v-model:page-size="pageSize" :total="95" />
</template>
```

| Prop              | Type                | Default             | Meaning                                                                                   |
| ----------------- | ------------------- | ------------------- | ----------------------------------------------------------------------------------------- |
| `total`           | `number`            | Required            | Total number of results. Invalid or negative values count as zero; fractions are floored. |
| `pageSizeOptions` | `readonly number[]` | `[10, 20, 50, 100]` | Positive integer choices, deduplicated and sorted, including the current safe page size.  |
| `summary`         | `boolean`           | `true`              | Shows the result range in a polite, atomic live region, including on the server.          |

## Models and navigation

`v-model:page` starts at 1. `v-model:pageSize` starts at 20. Invalid page sizes use 20 for rendering. Pages are clamped to the available range, and the page model is updated when a shrinking total or a larger size makes its page unavailable. While `total` is 0, the page model is kept and the pager renders one page with "No results". Once a positive total arrives, an unavailable page is corrected. Choosing a size updates both models and resets the page to 1.

The list always includes the first and last pages and the current page ±2. A gap of one page is filled; larger gaps use an ellipsis hidden from assistive technology. Previous and Next are disabled at the boundaries. The current page has `aria-current="page"`.

Strings come from the configured locale. `showing` uses `{from}`, `{to}` and `{total}`, and `pageLabel` uses `{page}`. Empty results use `noResults`.

## Wiring a table with `useTableState`

Call `useTableState` in `setup()` (or `<script setup>`) so its watch belongs to the component's scope. It returns refs for `page`, `pageSize`, `sort` and `filters`; it performs no fetching. Replacing or mutating sort or filters, or changing page size, resets page to 1 at once (synchronously). Changing page alone leaves it unchanged.

```vue
<script setup lang="ts">
import { TPagination, TFilterChips, useTableState, type FilterField } from 'tabler-vue'

const { page, pageSize, sort, filters } = useTableState({
  pageSize: 20,
  sort: { key: 'name', dir: 'asc' },
})
const fields: FilterField[] = [
  { key: 'name', label: 'Name', type: 'text' },
  { key: 'amount', label: 'Amount', type: 'number' },
]
// Use these refs in your own data query; the example total represents its result count.
const total = 95
</script>

<template>
  <TFilterChips v-model="filters" :fields="fields" />
  <button type="button" @click="sort = { key: 'name', dir: 'desc' }">Sort by name descending</button>
  <TPagination v-model:page="page" v-model:page-size="pageSize" :total="total" />
</template>
```

The optional initial `page` uses a finite positive integer or defaults to 1. The optional initial `pageSize` uses a finite positive integer or defaults to 20. `sort` defaults to `null` and uses `TableSort`, `{ key: string; dir: 'asc' | 'desc' }`. `filters` defaults to `[]`. Initial sort and filter clauses are copied, so changes to the options do not alter the returned state.
