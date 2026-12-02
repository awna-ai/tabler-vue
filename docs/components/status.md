---
title: Status
since: '@tabler/core 1.6.0'
---

# Status

Import `TStatus` and `TStatusDot` from `tabler-vue`.

```vue
<TStatus>Online</TStatus>
<TStatus color="green" dot animated>Online</TStatus>
<TStatus lite>Available</TStatus>
<TStatusDot color="red" label="Offline" />
```

## Props

| Component    | Prop       | Type          | Default | Meaning                                                         |
| ------------ | ---------- | ------------- | ------- | --------------------------------------------------------------- |
| Both         | `color`    | `TablerColor` | —       | Status colour; without a class Tabler uses secondary.           |
| `TStatus`    | `dot`      | `boolean`     | `false` | Adds a decorative first dot.                                    |
| Both         | `animated` | `boolean`     | `false` | Pulses the dot. On `TStatus` this has no effect without `dot`.  |
| `TStatus`    | `lite`     | `boolean`     | `false` | Uses body-coloured text, a transparent background and a border. |
| `TStatusDot` | `label`    | `string`      | —       | Trimmed accessible name.                                        |

Invalid runtime colours add no colour class. Tabler's own CSS stops the pulse under `prefers-reduced-motion: reduce`.

## Slots, events and attributes

`TStatus`'s default slot holds status text after the optional dot. `TStatusDot` has no slot. Native attributes pass through to the span roots. Neither component emits component events.

## Accessibility

Colour carries no meaning to a screen reader, so the status text or standalone dot's `label` must state its meaning. A dot inside a status is hidden from screen readers. A standalone dot with a non-blank string label has `role="img"` and an accessible name; otherwise it is hidden.

## Color contrast

Tabler's theme decides contrast; the component adds no color of its own. The library's specs check axe's contrast rule for the `lite` status: it passes in both light and dark themes, measured with axe-core against `@tabler/core` 1.7.5's default theme. The specs do not check contrast for the tinted colors.

A project needing WCAG AA should check its own theme's colors, or use `lite`.
