---
title: Signal
since: '@tabler/core 1.6.0'
---

# Signal

`TSignal` displays read-only signal strength as bars. Import it and the `SignalBars` type from `tabler-vue`.

## Props

| Prop    | Type          | Default  | Meaning                                     |
| ------- | ------------- | -------- | ------------------------------------------- |
| `level` | `number`      | Required | Number of active bars, rounded and clamped. |
| `bars`  | `SignalBars`  | `3`      | Bar count: `2`, `3`, `4` or `5`.            |
| `color` | `TablerColor` | —        | Colours the signal.                         |
| `label` | `string`      | —        | Overrides the accessible name.              |

Attributes pass through to the root `span.signal`. Unsupported runtime colours are ignored. Unsupported bar counts fall back to three.

## Strength

```vue
<TSignal :level="2" :bars="4" color="green" />
<TSignal :level="4" :bars="5" label="Wi-Fi strong" />
```

The active count is `Math.round(level)`, clamped between zero and the bar count. For example, `1.6` activates two bars, `7` with three bars activates three, and a negative level activates none. Non-finite values, including `NaN` and `Infinity`, activate none.

## Accessible name

The root has `role="img"`. By default its name comes from the `signal` locale key: `Signal {level} of {bars}`. Both placeholders use the rounded, clamped counts, so level `7` with three bars reads `Signal 3 of 3`.

Configure the key through `provideTablerVue({ locale })` or `TConfigProvider`; see [configuration](../guide/config.md). A supplied `label` replaces the default name. The component has no slots or events.
