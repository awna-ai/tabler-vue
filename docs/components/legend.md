---
title: Legend
since: '@tabler/core 1.6.0'
---

# Legend

`TLegend` displays a dot, a label and an optional value. `TLegendList` arranges legends in a row or column. Import both components and the `LegendSize` type from `tabler-vue`.

## Legend props

| Prop    | Type               | Default | Meaning                                                |
| ------- | ------------------ | ------- | ------------------------------------------------------ |
| `label` | `string`           | —       | Text beside the dot.                                   |
| `color` | `TablerColor`      | —       | Colour class on the legend root, inherited by the dot. |
| `value` | `string \| number` | —       | Value rendered as text.                                |
| `unit`  | `string`           | —       | Smaller unit following the value.                      |
| `off`   | `boolean`          | `false` | Dims the legend and greys its dot.                     |
| `size`  | `LegendSize`       | `'md'`  | `'lg'` moves the value to a second grid row.           |

Attributes pass through to the root `span.legend`. Unsupported runtime colours are ignored. Unsupported runtime sizes render as `'md'`.

## Slots

| Slot      | Scope | Meaning                                         |
| --------- | ----- | ----------------------------------------------- |
| `default` | —     | Replaces label text.                            |
| `value`   | —     | Replaces value text; the unit still follows it. |

Without a label or default slot, no label span renders. Without a value or value slot, no value span renders, even if a unit is supplied.

## Values and size

```vue
<TLegend label="Storage" color="blue" value="1,234" unit="GB" size="lg" />
<TLegend label="API" color="green" :value="99.9" unit="%" />
```

Pass pre-formatted value and unit text for currency, percentages or locale-specific numbers. Numbers use `String(value)`, so `1234.5` renders as `1234.5`. There is no `Intl` formatting, keeping server and client text identical. The `legend-value` class supplies tabular figures.

The colour class belongs on the root; the dot inherits it. `off` dims the legend and greys its dot but tells a screen reader nothing, so when the state matters, put it in the label text (for example "Storage (hidden)") or in a `visually-hidden` span inside the default slot. The component is a span with no events, and an interactive toggling legend waits for a later batch.

## Legend lists

| Prop       | Type      | Default | Meaning                                       |
| ---------- | --------- | ------- | --------------------------------------------- |
| `vertical` | `boolean` | `false` | Stacks legends vertically.                    |
| `divided`  | `boolean` | `false` | Adds dividers between direct legend children. |

```vue
<TLegendList divided>
  <TLegend label="API" color="green" value="99.9" unit="%" />
  <TLegend label="Storage" color="blue" value="1,234" unit="GB" />
  <TLegend label="Reviews" color="orange" :value="42" off />
</TLegendList>
```

`TLegendList` has a default slot and no events. Attributes pass through to its root `div.legend-list`. It adds no wrapper around slot content. Keep each `TLegend` a direct child so the divided-list selector can draw the divider.
