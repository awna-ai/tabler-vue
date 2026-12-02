# Filter chips

since: @tabler/core 1.6.0

`TFilterChips` renders editable, removable clauses as Tabler tags. Each editor opens in a `TDropdownPanel`. Import Tabler's stylesheet in your application.

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { TFilterChips, type FilterClause, type FilterField } from 'tabler-vue'

const filters = ref<FilterClause[]>([])
const fields: FilterField[] = [
  { key: 'name', label: 'Name', type: 'text' },
  { key: 'amount', label: 'Amount', type: 'number' },
  { key: 'created', label: 'Created', type: 'date' },
  {
    key: 'status',
    label: 'Status',
    type: 'enum',
    options: [
      { value: 'draft', label: 'Draft' },
      { value: 'ready', label: 'Ready' },
    ],
  },
  { key: 'archived', label: 'Archived', type: 'presence' },
]
</script>

<template>
  <TFilterChips v-model="filters" :fields="fields" />
</template>
```

| Prop     | Type                     | Default  | Meaning                                                                                                                                             |
| -------- | ------------------------ | -------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| `fields` | `readonly FilterField[]` | Required | Available fields. Keys must be unique. Each field has `key`, `label`, `type` and optional readonly `options` of `{ value: string; label: string }`. |

## Model and operators

The default `v-model` is a `FilterClause[]`, defaulting to `[]`. A clause has `{ field: string; op: FilterOp; value?: string | number; value2?: string | number }`. Writes create new arrays and never mutate supplied clauses.

| Field type | Operators, in default order        | Values                                                                      |
| ---------- | ---------------------------------- | --------------------------------------------------------------------------- |
| `text`     | `contains`, `eq`, `neq`            | A non-empty trimmed string.                                                 |
| `number`   | `eq`, `neq`, `gt`, `lt`, `between` | Finite numbers, emitted as numbers.                                         |
| `date`     | `eq`, `gt`, `lt`, `between`        | `YYYY-MM-DD` strings; `gt` reads “after” and `lt` reads “before”.           |
| `enum`     | `eq`, `neq`                        | An option value, displayed using its label. No value is selected initially. |
| `presence` | `present`, `absent`                | No `value` or `value2` keys.                                                |

Only `between` takes `value2`. Both values are required and the first must be less than or equal to the second. Numbers and dates display as supplied, without locale-dependent formatting.

There is one clause per field. Add filter lists only unused fields and stays rendered but disabled once every field is used. Clicking a chip edits its clause in place; its field cannot change. Unknown field clauses are hidden and survive edits and removals of other clauses. If incoming clauses repeat a known field, only the first clause is shown; later clauses for that field are hidden and kept untouched by edits and removals. Clear all empties the entire model, including hidden clauses, and appears only when at least one known clause is shown.

## Drafts and focus

Every open creates a fresh draft. Adding starts with the first available field and its default operator; editing starts with the clause's values, falling back to the field's first operator for an unsupported operator. Changing fields clears the draft values and resets the operator. Leaving `between` drops the second value. Apply stays disabled until the draft is valid.

Apply closes the panel and focuses the applied chip's edit button, including when the last add disables Add filter. Removal focuses the next chip, then the previous chip, then Add filter. Clear all focuses Add filter. Escape discards the draft and returns focus to its trigger. Tab moves through the editor and closes it at the boundary, following the dropdown panel's Tab-out rule.

All interface strings and operator labels come from the configured locale. `removeFilter` fills its `{label}` token with the chip's full text. Field and option labels are supplied by the caller.

See [Pagination](./pagination.md#wiring-a-table-with-usetablestate) for wiring filters and paging together with `useTableState`.
