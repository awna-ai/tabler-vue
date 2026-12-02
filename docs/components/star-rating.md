---
title: Star rating
since: '@tabler/core 1.6.0'
---

# Star rating

`TStarRating` displays a read-only rating using the library's own five-point SVG star. Import it from `tabler-vue`.

## Props

| Prop    | Type          | Default    | Meaning                                          |
| ------- | ------------- | ---------- | ------------------------------------------------ |
| `value` | `number`      | Required   | Rating, clamped between zero and the star count. |
| `max`   | `number`      | `5`        | Integer star count from `1` to `10`.             |
| `color` | `TablerColor` | `'yellow'` | Colours filled stars only.                       |
| `label` | `string`      | —          | Overrides the accessible name.                   |

Attributes pass through to the root `span.stars`. Unsupported runtime colours leave filled stars grey while preserving their fill. Invalid maximums, including fractions and non-finite values, fall back to five stars.

## Rating

```vue
<TStarRating :value="3.5" />
<TStarRating :value="7" :max="10" color="orange" label="Reviews: seven of ten" />
```

The shown value is clamped to zero through the star count. Non-finite values, including `NaN` and `Infinity`, count as zero. Filled stars round to whole stars using `Math.round(shown)`: `3.5` fills four and `3.4` fills three. There are no half-star glyphs.

## Accessible name

The root has `role="img"`; each SVG is hidden from assistive technology and cannot receive focus. The `starRating` locale key defaults to `{value} out of {max}`. It rounds the shown value to one decimal place and uses `String`, so `3.5` reads `3.5 out of 5`, even though four stars are filled. A value of `9` with five stars reads `5 out of 5`.

Configure the key through `provideTablerVue({ locale })` or `TConfigProvider`; see [configuration](../guide/config.md). A supplied `label` replaces the default name.

The component has no slots or events. An interactive rating input will come with the form components.
