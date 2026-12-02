---
title: Divider
since: '@tabler/core 1.6.0'
---

# Divider

Import `TDivider` and `DividerAlign` from `tabler-vue`.

```vue
<TDivider />
<TDivider label="Or" />
<TDivider align="start">Continue</TDivider>
```

## Props

| Prop    | Type           | Default    | Meaning                                                                |
| ------- | -------------- | ---------- | ---------------------------------------------------------------------- |
| `label` | `string`       | —          | Text between the lines.                                                |
| `align` | `DividerAlign` | `'center'` | `'start'`, `'center'` or `'end'`. Invalid runtime values stay centred. |

## Slots

The default slot replaces the label. Label or slot content is wrapped in a `span`, as Tabler's `hr-text` layout requires. The component emits no component events.

## Accessibility

Without a non-blank label or default slot the component renders a native `hr`. Empty or whitespace-only labels count as no label. With label or slot content it renders `div.hr-text` and ordinary text. The labelled divider has no `separator` role so its children remain readable to assistive technology.
