---
title: Tracking
since: '@tabler/core 1.6.0'
---

# Tracking

`TTracking` displays a labelled sequence of blocks. Import it and the `TrackingBlock` type from `tabler-vue`.

## Props

| Prop      | Type                       | Default  | Meaning                      |
| --------- | -------------------------- | -------- | ---------------------------- |
| `blocks`  | `readonly TrackingBlock[]` | Required | Blocks in display order.     |
| `label`   | `string`                   | Required | Accessible name of the list. |
| `squares` | `boolean`                  | `false`  | Makes each block square.     |

Attributes pass through to the root `div.tracking`. An empty array renders an empty list.

## Blocks

```vue
<TTracking
  label="Uptime"
  :blocks="[{ title: 'Up', color: 'success' }, { title: 'Down', color: 'danger' }, { title: 'No data' }]"
  squares
/>
```

Each `TrackingBlock` has a required `title: string` and optional `color: TablerColor`. Its title supplies both visually hidden accessible text inside the list item and the native hover title. Include the status in the title so colour is not the only way to understand a block. Missing and unsupported runtime colours leave Tabler's default grey background.

The component has no slots or events. A later release will add a tooltip.
