---
title: Count up
since: '@tabler/core 1.6.0'
---

# Count up

Import `TCountUp` from `tabler-vue`. It shows a number that counts up to its value through Tabler's own count-up
widget, formatted with grouping, decimals, a prefix and a suffix. It is one of the
[Tabler widgets](../guide/widgets.md).

```vue
<script setup lang="ts">
import { TCountUp } from 'tabler-vue'
</script>

<template>
  <div class="h1"><TCountUp :value="78420" prefix="$" /></div>
  <div class="h3"><TCountUp :value="208" format="time" /></div>
</template>
```

## Props

| Prop        | Type                        | Default    | Meaning                                                                       |
| ----------- | --------------------------- | ---------- | ----------------------------------------------------------------------------- |
| `value`     | `number`                    | —          | The number counted to; in minutes with `format="time"`.                       |
| `start`     | `number`                    | `0`        | The number counting starts from.                                              |
| `duration`  | `number`                    | `2`        | How long the count takes, in seconds. `0` shows the number at once.           |
| `decimals`  | `number`                    | `0`        | Decimal places.                                                               |
| `grouping`  | `boolean`                   | `true`     | Groups thousands with `separator`.                                            |
| `separator` | `string`                    | `','`      | The thousands separator.                                                      |
| `decimal`   | `string`                    | `'.'`      | The decimal mark.                                                             |
| `prefix`    | `string`                    | `''`       | Text before the number, such as a currency sign.                              |
| `suffix`    | `string`                    | `''`       | Text after the number, such as a unit.                                        |
| `format`    | `'number' \| 'time'`        | `'number'` | `time` shows a value in minutes as `h:mm`.                                    |
| `formatter` | `(value: number) => string` | —          | Writes each number its own way, in place of the options above.                |
| `easing`    | `boolean`                   | `true`     | Slows the count down towards its end.                                         |
| `inView`    | `boolean`                   | `true`     | Waits until the number scrolls into view before counting. `false` starts now. |

Other attributes go on the `<span>`.

## Events

| Event        | Payload   | When                                                         |
| ------------ | --------- | ------------------------------------------------------------ |
| `start`      | —         | A count starts.                                              |
| `complete`   | —         | A count ends, or the number is shown at once.                |
| `load-error` | `unknown` | The widget failed to start ([widgets](../guide/widgets.md)). |

## Behaviour and accessibility

- The server and the first render show the plain number (`1234.5`, or `3:28` for a time), as Tabler's own markup does.
  Once the widget has loaded it shows `start`, formatted, and counts to the value when the number scrolls into view
  (at once with `:in-view="false"`). Until it loads, and if it fails to start, the plain number stays and follows a
  new `value`. A `value` that is not a finite number shows nothing.
- A new `value` counts on from where the number is, in the same widget; one set before the number has scrolled into
  view is where the count goes once it does. A new option (a prefix, a separator, the
  duration) restarts the widget on the current value. Keep a `formatter` stable: one made fresh on each render
  restarts the widget each time ([widgets](../guide/widgets.md#options-that-recreate-a-widget)).
- With the reduced-motion setting on, the number is shown at once, without counting, by Tabler's own rule.
- It is plain text, not focusable. A screen reader that reads it during a count hears the number reached so far;
  count only numbers that are fine to read that way, or set `:duration="0"`.

## Markup on your page

When the widget's chunk loads, Tabler's code also starts a count on any element on the page that matches
`[data-countup]` or `[data-tblr-countup]`, as its own pages do ([widgets](../guide/widgets.md#markup-on-your-page-that-a-widget-picks-up)).
