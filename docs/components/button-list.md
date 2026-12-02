---
title: Button list
since: '@tabler/core 1.6.0'
---

# Button list

Import `TButtonList`, `TButton` and `ButtonListAlign` from `tabler-vue`.

<Demo name="button-list" />

<<< @/examples/button-list.vue

## Props

| Prop    | Type              | Default   | Meaning                                     |
| ------- | ----------------- | --------- | ------------------------------------------- |
| `align` | `ButtonListAlign` | `'start'` | `'start'`, `'center'` or `'end'` alignment. |

An invalid runtime alignment falls back to `'start'`. The `div.btn-list` wraps its children with Tabler's flex layout and gap.

## Slots, events and attributes

The default slot holds buttons or links. Native attributes pass through to the root. There are no component events.

## Accessibility

The wrapper adds no role. Add `role="group"` and an accessible name when the buttons form a related group. Each button still needs its own text or accessible name.
