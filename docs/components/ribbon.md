---
title: Ribbon
since: '@tabler/core 1.6.0'
---

# Ribbon

Import `TRibbon` and `RibbonPosition` from `tabler-vue`. Place `TRibbon` inside a `TCard`: the card is its positioned parent.

```vue
<TCard>
  <TRibbon>New</TRibbon>
  <TCardBody>Monthly report</TCardBody>
</TCard>

<TCard>
  <TRibbon color="green" position="top-start" bookmark label="Featured">
    <svg class="icon" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
      <path d="M4 4h16v16H4z" />
    </svg>
  </TRibbon>
  <TCardBody>Storage</TCardBody>
</TCard>
```

## Props

| Prop       | Type             | Default | Meaning                                                                                               |
| ---------- | ---------------- | ------- | ----------------------------------------------------------------------------------------------------- |
| `color`    | `TablerColor`    | —       | Solid background and matching foreground. With no colour, Tabler supplies its primary ribbon styling. |
| `position` | `RibbonPosition` | `'end'` | Edge and placement from the table below.                                                              |
| `bookmark` | `boolean`        | `false` | Adds the notched bookmark shape.                                                                      |
| `label`    | `string`         | —       | Adds visually hidden text after the slot. Blank labels create no span.                                |

Invalid runtime colours add no class; invalid positions fall back to `'end'`.

The first word names the edge the ribbon hangs on, and the second names the end of that edge. The single-word default `'end'` hangs near the top of the end edge. Start and end follow the stylesheet's text direction.

| Position         | Placement                                  |
| ---------------- | ------------------------------------------ |
| `'end'`          | End edge, near the top (Tabler's default). |
| `'start'`        | Start edge, near the top.                  |
| `'end-bottom'`   | End edge, near the bottom.                 |
| `'start-bottom'` | Start edge, near the bottom.               |
| `'top-end'`      | Top edge, near the end.                    |
| `'top-start'`    | Top edge, near the start.                  |

## Slots and attributes

The default slot holds text or an icon. Native attributes pass through to the `div.ribbon` root. The component emits no component events.

## Accessibility

Put an icon-only ribbon's meaning in `label` and mark the icon `aria-hidden="true"`. The label is a `span.visually-hidden`, so it stays in the reading order. A ribbon has no implicit role or `aria-label`; a name on a role-less `div` is not announced. When the slot already says the meaning in text, omit `label` to avoid repeating it.
