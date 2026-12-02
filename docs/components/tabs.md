---
title: Tabs
since: '@tabler/core 1.6.0'
---

# Tabs

Import `TTabs`, and the types `TTabsItem` and `TabsVariant`, from `tabler-vue`. Pass the tabs as data, and fill each
panel from the `panel` slot, which receives the tab it belongs to.

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { TTabs, type TTabsItem } from 'tabler-vue'

const tab = ref('home')
const tabs: TTabsItem[] = [
  { value: 'home', label: 'Home' },
  { value: 'profile', label: 'Profile' },
  { value: 'billing', label: 'Billing', disabled: true },
]
</script>

<template>
  <TTabs v-model="tab" :items="tabs" card>
    <template #panel="{ item }">
      <HomePanel v-if="item.value === 'home'" />
      <ProfilePanel v-else-if="item.value === 'profile'" />
    </template>
  </TTabs>
</template>
```

## Props

| Prop          | Type                   | Default  | Meaning                                                                                          |
| ------------- | ---------------------- | -------- | ------------------------------------------------------------------------------------------------ |
| `items`       | `readonly TTabsItem[]` | —        | The tabs, in order. Each `value` must be unique among them.                                      |
| `v-model`     | `string \| undefined`  | —        | The shown tab's `value`. With none, or one no tab has, the first enabled tab shows.              |
| `variant`     | `'tabs' \| 'pills'`    | `'tabs'` | Tabler's tab style (`nav-tabs`) or pills (`nav-pills`).                                          |
| `card`        | `boolean`              | `false`  | Renders a card: the tabs in its header (`card-header-tabs` or `-pills`), the panels in its body. |
| `fill`        | `boolean`              | `false`  | Spreads the tabs across the full width (`nav-fill`).                                             |
| `label`       | `string \| undefined`  | —        | The tab list's accessible name, for a page with more than one set of tabs.                       |
| `keepMounted` | `boolean`              | `false`  | Keeps every panel mounted, hidden while not shown, so its state (form input, scroll) stays.      |

`TTabsItem` has `value` and `label` (strings) and an optional `disabled`.

## Slots

| Slot    | Props              | Replaces                                         |
| ------- | ------------------ | ------------------------------------------------ |
| `tab`   | `{ item, active }` | A tab's label, for an icon or a badge beside it. |
| `panel` | `{ item, active }` | A panel's content.                               |

## The shown tab

- A press, or an arrow key, shows a tab and writes its `value` to `v-model`. A change your app makes to `v-model` shows
  that tab.
- A missing `v-model`, or a value no tab has, shows the first enabled tab and is not written back.
- Only the shown panel's content is rendered unless `keepMounted` is set; every panel's element stays, so each tab
  stays linked to its panel.

## Behaviour and accessibility

- The tabs follow the WAI-ARIA tabs pattern through Reka UI's Tabs: a `tablist` of `tab` buttons, each linked to its
  `tabpanel` by `aria-controls` and `aria-labelledby`, with `aria-selected` on the shown one.
- The arrow keys move between tabs and show each one as it is reached; Home and End go to the first and last. Disabled
  tabs are skipped, and the keys wrap. Only the shown tab is in the Tab order. In a right-to-left layout (`dir` from
  `TConfigProvider`) the left and right keys swap.
- A disabled tab is a disabled button, so a press does nothing.
- A `tab` slot that shows only an icon must give the tab a name, such as a `visually-hidden` span with the label.
- Values may hold any text: each tab's and panel's id encodes it, so a space never breaks the link between them.
- Tabler's palette: the shown pill in the dark theme is `#066fd1` on `#15222d`, 3.23:1, under WCAG AA's 4.5:1 for
  text. The tab style passes in both themes with `@tabler/core` 1.7.5; with 1.6.0, an inactive tab's text in the dark
  theme is `#737373`, 3.78:1 on the page and 3.19:1 on a card. A project that needs AA should check its own theme.
