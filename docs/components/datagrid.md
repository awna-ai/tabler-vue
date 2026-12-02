---
title: Data grid
since: '@tabler/core 1.6.0'
---

# Data grid

`TDatagrid` lays out label and value pairs in Tabler's responsive grid (`datagrid`), and `TDatagridItem` is one pair.
Import both from `tabler-vue`.

```vue
<script setup lang="ts">
import { TBadge, TDatagrid, TDatagridItem } from 'tabler-vue'
</script>

<template>
  <TDatagrid>
    <TDatagridItem title="Registrar">Third party</TDatagridItem>
    <TDatagridItem title="Port number">3306</TDatagridItem>
    <TDatagridItem title="Status">
      <TBadge color="green" variant="light">Active</TBadge>
    </TDatagridItem>
    <TDatagridItem>
      <template #title>Expiration date</template>
      2026-12-31
    </TDatagridItem>
  </TDatagrid>
</template>
```

## Markup

The grid is a description list, so a screen reader announces each value with its label: `dl.datagrid` holds one `div`
per item, each with a `dt.datagrid-title` and a `dd`. The list and each value carry `mb-0`, so the browser's default
list margins stay out of Tabler's grid gap. Attributes on `TDatagrid` pass through to the `dl`, and attributes on
`TDatagridItem` to its `div`.

## Data grid

`TDatagrid` has no props and no events. Its default slot holds the items; keep each `TDatagridItem` a direct child,
since a `dl` takes only `div`, `dt` and `dd` children.

## Data grid item props

| Prop    | Type     | Default | Meaning                                     |
| ------- | -------- | ------- | ------------------------------------------- |
| `title` | `string` | —       | The label, rendered as text, never as HTML. |

## Data grid item slots

| Slot      | Scope | Meaning                         |
| --------- | ----- | ------------------------------- |
| `title`   | —     | Replaces the `title` text.      |
| `default` | —     | The value: text or any content. |

An item with neither a `title` nor a `title` slot keeps an empty label, so its value stays paired in the list.

## Tabler versions

`@tabler/core` 1.6.0 styles only `datagrid` and `datagrid-title`. Later versions add a horizontal layout
(`datagrid-horizontal`), fixed column counts (`datagrid-cols-1` to `datagrid-cols-4`) and the `datagrid-item` and
`datagrid-content` hooks. Every class tabler-vue emits must exist from 1.6.0 on, so these are not offered yet; they
come once the lowest supported Tabler version has them. To change the column width meanwhile, set Tabler's
`--tblr-datagrid-item-width` on the grid, for example `style="--tblr-datagrid-item-width: 10rem"`.
