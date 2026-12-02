---
title: Stat tile
since: '@tabler/core 1.6.0'
---

# Stat tile

`TStatTile` displays a labelled value in a Tabler card. Import it and the `StatTileChange` type from `tabler-vue`.

## Props

| Prop      | Type               | Default  | Meaning                                                               |
| --------- | ------------------ | -------- | --------------------------------------------------------------------- |
| `label`   | `string`           | Required | The value's label.                                                    |
| `value`   | `string \| number` | Required | The value, rendered as text.                                          |
| `sub`     | `string`           | —        | Optional secondary text below the value.                              |
| `tone`    | `TablerColor`      | —        | Colors the card's start strip and the icon avatar's light background. |
| `change`  | `StatTileChange`   | —        | A `{ text: string, tone: TablerColor }` light badge beside the value. |
| `loading` | `boolean`          | `false`  | Replaces content with placeholders and a loading announcement.        |

Attributes pass through to the root `.card`. Without `tone`, there is no start strip and the icon avatar is untinted. Unsupported runtime tones are ignored, including a change badge's tone.

## Slots

| Slot        | Scope | Meaning                                              |
| ----------- | ----- | ---------------------------------------------------- |
| `icon`      | —     | Content inside an avatar beside the label and value. |
| `breakdown` | —     | Content below the main row, inside the card body.    |
| `sparkline` | —     | Content after the card body, with no wrapper.        |

## Values and change

```vue
<TStatTile
  label="Revenue"
  value="$1,234.50"
  sub="This month"
  tone="blue"
  :change="{ text: '+8%', tone: 'green' }"
/>
```

Pass pre-formatted text for currency, percentages or locale-specific numbers. A number is converted with `String(value)`, so `1234.5` renders as `1234.5`. The component performs no `Intl` formatting, keeping server and client text identical. The value uses tabular figures through an inline `font-variant-numeric: tabular-nums` style.

The change uses `TBadge` with `variant="light"` and its own tone, independently of the card's tone. The badge's tone is colour only and is not read by a screen reader, so `change.text` must carry the direction itself, with a sign or a word (for example `+8%` or `Down 3%`). Check the [badge contrast guidance](./badge.md#color-contrast) for light badges and your application's theme.

## Loading

```vue
<TStatTile label="Open orders" :value="42" sub="This week" loading />
```

While loading, the card body has `aria-busy="true"`. The label and icon stay visible. An assistive-technology-hidden placeholder replaces the value, with a second placeholder only when `sub` is supplied. A visually hidden `role="status"` region is always present as a direct child of the card, after the optional start strip and before the card body, outside the busy subtree. It reads the locale's `loading` text (`Loading` by default) only while loading and is empty otherwise. Configure the text through the [configuration provider](../guide/config.md).

The value, change badge, sub text, breakdown and sparkline are absent while loading. Once loading ends, they return and `aria-busy` is removed.

## Optional chart and breakdown

```vue
<TStatTile label="Open orders" :value="42">
  <template #breakdown>
    <p>30 paid, 12 awaiting payment</p>
  </template>
  <template #sparkline>
    <OrderTrend />
  </template>
</TStatTile>
```

The sparkline slot is the only way to add a chart. The library ships no chart library or chart dependency. The slot renders as the card's last child, immediately after `.card-body`, without a wrapper so a caller's chart can span the card width. The breakdown slot stays inside the card body, below its main row.
