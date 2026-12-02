---
title: Steps
since: '@tabler/core 1.6.0'
---

# Steps

Import `TSteps`, `TStep`, `TProgressSteps` and `StepsColor` from `tabler-vue`.

```vue
<TSteps counter label="Checkout" color="blue">
  <TStep>Account</TStep>
  <TStep active>Payment</TStep>
  <TStep>Complete</TStep>
</TSteps>
<TProgressSteps :total="4" :value="2" />
```

## Steps props

| Component | Prop       | Type         | Default       | Meaning                          |
| --------- | ---------- | ------------ | ------------- | -------------------------------- |
| `TSteps`  | `color`    | `StepsColor` | Theme primary | Colours the dots and connectors. |
| `TSteps`  | `counter`  | `boolean`    | `false`       | Numbers the dots.                |
| `TSteps`  | `vertical` | `boolean`    | `false`       | Stacks the steps vertically.     |
| `TSteps`  | `label`    | `string`     | —             | Names the ordered list.          |
| `TStep`   | `active`   | `boolean`    | `false`       | Marks the current step.          |

Both components have a default slot and no component events. `TSteps` adds no wrapper around its slot. Keep `TStep` components as direct children so Tabler's connectors and upcoming-step selectors apply.

Mark exactly one step `active`. The steps after it read as upcoming; with none active, every step reads as done. This is Tabler's CSS behaviour, not a computed completion state.

`StepsColor` accepts only the twelve palette colours: `blue`, `azure`, `indigo`, `purple`, `pink`, `red`, `orange`, `yellow`, `lime`, `green`, `teal` and `cyan`. Tabler defines no `steps-*` class for theme colours such as `primary` or `success`. Omitting colour uses the theme primary; invalid runtime colours add no class.

## Progress steps props

| Prop    | Type          | Default     | Meaning                                                                      |
| ------- | ------------- | ----------- | ---------------------------------------------------------------------------- |
| `total` | `number`      | Required    | Rounded and clamped to 1–50; non-finite values become 1.                     |
| `value` | `number`      | Required    | Completed steps, rounded and clamped to 0–total; non-finite values become 0. |
| `color` | `TablerColor` | `'primary'` | Colours completed pills. Invalid runtime colours fall back to primary.       |
| `label` | `string`      | Locale      | Overrides the progress bar's name.                                           |

`TProgressSteps` has no slots or component events. Each completed pill gets the selected background colour; remaining pills use Tabler's border colour.

## Accessibility

A blank `label` on `TSteps` emits no `aria-label`.

`TStep` gives the active list item `aria-current="step"`. The list preserves its ordered-list semantics. `TStep` has no link prop.

`TProgressSteps` has `role="progressbar"`, minimum zero, and maximum and current values matching its normalized counts. A blank or absent label uses the `progressSteps` locale key, English default `{value} of {total} steps`. Set it through `provideTablerVue({ locale })` or `TConfigProvider`.
