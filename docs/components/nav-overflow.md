---
title: Nav overflow
since: '@tabler/core 1.6.0'
---

# Nav overflow

Import `TNavOverflow`, and the type `TNavOverflowItem`, from `tabler-vue`. It renders a row of Tabler nav links that
never wraps: the items that do not fit move into a "More" dropdown at the end of the row, and come back as the row
widens. Tabler has no component page for it; it is built from Tabler's nav and dropdown markup.

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { TNavOverflow, type TNavOverflowItem } from 'tabler-vue'

const section = ref('overview')
const sections: TNavOverflowItem[] = [
  { value: 'overview', label: 'Overview', href: '/project/overview' },
  { value: 'activity', label: 'Activity', href: '/project/activity' },
  { value: 'members', label: 'Members', href: '/project/members' },
  { value: 'billing', label: 'Billing', href: '/project/billing', disabled: true },
  { value: 'settings', label: 'Settings', href: '/project/settings' },
]
</script>

<template>
  <TNavOverflow v-model="section" :items="sections" label="Project sections" />
</template>
```

## Props

| Prop      | Type                          | Default  | Meaning                                                                                  |
| --------- | ----------------------------- | -------- | ---------------------------------------------------------------------------------------- |
| `items`   | `readonly TNavOverflowItem[]` | —        | The items, in order. Each `value` must be unique among them.                             |
| `label`   | `string`                      | —        | The `nav` landmark's accessible name.                                                    |
| `v-model` | `string \| undefined`         | —        | The current item's `value`. With none, or one no item has, no item is current.           |
| `variant` | `'tabs' \| 'pills'`           | `'tabs'` | Tabler's tab style (`nav-tabs`) or pills (`nav-pills`). Any other value renders as tabs. |

`TNavOverflowItem` has `value` and `label` (strings), and an optional `href` and `disabled`. An item with an `href` is
a link; one without is a button.

## Events

| Event    | Payload                         | When                                                                                    |
| -------- | ------------------------------- | --------------------------------------------------------------------------------------- |
| `select` | `(value: string, event: Event)` | An enabled item is pressed, in the row or in the menu, after `v-model` takes its value. |

The event is the press's own `click`. The component never cancels it, so a link navigates as links do; an app with a
client-side router can call `event.preventDefault()` and route itself. A press on a link with Ctrl, Cmd, Shift or Alt,
which opens or downloads it elsewhere, is left to the browser: `v-model` keeps its value and `select` is not emitted.
A middle click opens the link the same way.

## Slots

| Slot   | Props                    | Replaces                                                                                    |
| ------ | ------------------------ | ------------------------------------------------------------------------------------------- |
| `item` | `{ item, active, menu }` | An item's content, for an icon or a badge beside the label. `menu` is true inside the menu. |

## Fitting the row

- On the server, and in the browser until it is measured, the row shows every item and wraps as Tabler's nav does.
- Once mounted, it measures each item and keeps, in order, the longest run of items from the start that fits beside the
  "More" trigger. The rest go into the menu in their order. When every item fits, there is no trigger.
- The current item always stays in the row, after that run, wherever it is in the list: choosing an item from the menu
  brings it into the row, and the menu takes whatever no longer fits.
- The row follows its own width through a `ResizeObserver`, read in the next animation frame, so while a row narrows
  it shows its old fit for one frame. It measures again when the
  items, the variant or the trigger's text change, and when an item in the row changes size (a slot's content, a font
  that loads). An item's content inside the menu is not measured until it is back in the row, so a field of
  your own that only the `item` slot shows (a count in a badge, say) changes a hidden item's width only once a pass runs;
  changing the item's `label` starts one.
- The trigger's text comes from the locale's `more` string (`'More'` by default), set through `TConfigProvider`.

## Behaviour and accessibility

- The row is a `nav` landmark named by `label`, holding a list of links (or buttons). The current item has `active` and
  `aria-current`: `"page"` for a link and `"true"` for a button.
- Tab moves through the row's items in order, then the "More" trigger. The menu is a `TDropdown`: Enter, Space or the
  down arrow opens it on its first item, the arrow keys, Home and End move between its items, Enter chooses one, and
  Escape closes it. Focus returns to the trigger.
- A disabled link is rendered without its `href` and with `aria-disabled="true"`; a disabled button is disabled. In the
  menu a disabled item stays listed and cannot be chosen.
- An `item` slot that shows only an icon must still name the item, such as a `visually-hidden` span with the label.
- Tabler's palette: with `@tabler/core` 1.6.0, an inactive tab's text in the dark theme is `#737373`, 3.78:1, under WCAG
  AA's 4.5:1 for text; 1.7.5 passes. The current pill in the dark theme is `#066fd1` on `#15222d`, 3.23:1. A project that
  needs AA should check its own theme.
