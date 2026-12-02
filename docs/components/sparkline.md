---
title: Sparkline
since: '@tabler/core 1.6.0'
---

# Sparkline

Import `TSparkline` from `tabler-vue`. It draws a small inline chart (a line, bars, a win and loss chart or a circle)
through Tabler's own sparkline widget. It is one of the [Tabler widgets](../guide/widgets.md).

```vue
<script setup lang="ts">
import { TSparkline } from 'tabler-vue'
</script>

<template>
  <TSparkline label="Signups this week" :values="[3, 4, 2, 6, 5, 8, 7]" color="green" fill spot="last" />
  <TSparkline label="Daily balance" :values="[4, -2, 3, -1, 5]" type="bar" />
  <TSparkline label="Disk used" :values="[72]" type="circle" text="auto" size="lg" square />
</template>
```

## Props

| Prop         | Type                                        | Default  | Meaning                                                                |
| ------------ | ------------------------------------------- | -------- | ---------------------------------------------------------------------- |
| `label`      | `string`                                    | —        | What the chart shows. With the values, its accessible name.            |
| `values`     | `readonly number[]`                         | —        | The data. A circle takes one value as a share of `max` (default 100).  |
| `valuesText` | `string`                                    | —        | Replaces the values in the accessible name, for a long series.         |
| `type`       | `'line' \| 'bar' \| 'tristate' \| 'circle'` | `'line'` | The chart. `tristate` draws each value as up, down or zero.            |
| `width`      | `number`                                    | `80`     | The drawing's width in SVG units; the box takes its size from `size`.  |
| `height`     | `number`                                    | `24`     | The drawing's height in SVG units.                                     |
| `min`        | `number`                                    | —        | The bottom of the scale; without it, the data's own.                   |
| `max`        | `number`                                    | —        | The top of the scale; without it, the data's own.                      |
| `fill`       | `boolean`                                   | `false`  | Fills the area under a line.                                           |
| `spot`       | `'min' \| 'max' \| 'last'`                  | —        | Marks one point of a line.                                             |
| `pad`        | `number`                                    | `2`      | Space above and below a line, in SVG units.                            |
| `barGap`     | `number`                                    | `2`      | Space between bars.                                                    |
| `barRadius`  | `number`                                    | `2`      | Corner radius of bars.                                                 |
| `threshold`  | `number`                                    | —        | A dashed guide at this value; bars below it take the negative colour.  |
| `text`       | `string \| number`                          | —        | A text over the chart. `'auto'` shows the last value, or a circle's %. |
| `animation`  | `number`                                    | `300`    | How long a redraw tweens, in milliseconds. `0` redraws at once.        |
| `color`      | `TablerColor`                               | —        | The chart's colour, as a text colour class.                            |
| `size`       | `'sm' \| 'md' \| 'lg'`                      | —        | The box's size.                                                        |
| `square`     | `boolean`                                   | `false`  | Equal width and height, for a circle.                                  |
| `disabled`   | `boolean`                                   | `false`  | Greys out the chart.                                                   |

`SparklineType` and `SparklineSpot` are exported. Other attributes go on the `<span>`.

## Events

| Event        | Payload   | When                                                         |
| ------------ | --------- | ------------------------------------------------------------ |
| `load-error` | `unknown` | The widget failed to start ([widgets](../guide/widgets.md)). |

## Behaviour and accessibility

- It is an image to assistive technology (`role="img"`), named by `label` and the values it draws (a value that is not a finite number is left out of both): `Signups this week: 3, 4,
2, 6`. The drawing and any `text` inside it are hidden from it. For a long series, say what matters in
  `valuesText` ("up from 3 to 7"). With no values the name is the label alone, and nothing is drawn.
- The server and the first render show the empty, named box; the chart is drawn once the widget has loaded.
- New `values` redraw the live chart. Tabler tweens the redraw when the new drawing has the same size and the same
  parts in the same order, and otherwise draws it again. A line keeps its parts whatever the number of values (with a
  new number its line jumps to the new shape while its dot slides); bars keep them while their number stays and
  the zero line, drawn when the chart's range goes below zero (a negative value, or a negative `min` or `threshold`, unless `min` is set at or above zero), neither appears nor goes. A new option (the type, the scale, the size of the drawing) restarts the widget on the current values.
- With the reduced-motion setting on, a redraw happens at once, without the tween, by Tabler's own rule.
- It is not focusable and has no interaction.

## Markup on your page

When the widget's chunk loads, Tabler's code also draws a chart on any element on the page that matches
`[data-bs-toggle="sparkline"]` or `[data-tblr-toggle="sparkline"]`, as its own pages do
([widgets](../guide/widgets.md#markup-on-your-page-that-a-widget-picks-up)).
