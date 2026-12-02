---
title: Sidebar
since: '@tabler/core 1.6.0'
---

# Sidebar

`TSidebar` renders Tabler's vertical navbar: a brand and a column of links down the side of the page, which folds
behind a toggler on narrow screens, with groups for items with children. It takes the same `TNavItem` list as
[`TNavbar`](./navbar.md). Import it and the `TNavItem` and `SidebarExpand` types from `tabler-vue`. It fills
[`TPage`](./page.md)'s `sidebar` slot, and from the `expand` width the page pads its body by the sidebar's width.

```vue
<script setup lang="ts">
import { TNavbar, TPage, TSidebar, type TNavItem } from 'tabler-vue'

const items: TNavItem[] = [
  { key: 'home', label: 'Home', href: '/' },
  { key: 'reports', label: 'Reports', href: '/reports', badge: { label: 'New', color: 'primary' } },
  {
    key: 'settings',
    label: 'Settings',
    children: [
      { key: 'profile', label: 'Profile', href: '/settings/profile', active: true },
      { key: 'billing', label: 'Billing', href: '/settings/billing' },
    ],
  },
]
</script>

<template>
  <TPage>
    <template #sidebar>
      <TSidebar :items="items" dark>
        <template #brand>
          <a href="/"><img src="/logo.svg" alt="Acme" class="navbar-brand-image" /></a>
        </template>
      </TSidebar>
    </template>
    <template #header>
      <TNavbar :items="[{ key: 'help', label: 'Help', href: '/help' }]" />
    </template>
    Content
  </TPage>
</template>
```

## Props

| Prop     | Type                                                | Default   | Meaning                                                                             |
| -------- | --------------------------------------------------- | --------- | ----------------------------------------------------------------------------------- |
| `items`  | `readonly TNavItem[]`                               | `[]`      | The menu's entries, in order.                                                       |
| `expand` | `'sm' \| 'md' \| 'lg' \| 'xl' \| 'xxl' \| 'always'` | `'lg'`    | The width from which the sidebar shows as a column instead of a bar with a toggler. |
| `dark`   | `boolean`                                           | `false`   | Writes `data-bs-theme="dark"` on the sidebar, whatever the page's theme.            |
| `end`    | `boolean`                                           | `false`   | Adds `navbar-right`: the sidebar sits on the inline end of the page.                |
| `label`  | `string`                                            | locale    | The name of the menu's `nav` landmark (`Sidebar` by default).                       |
| `tag`    | `'aside' \| 'div'`                                  | `'aside'` | The root element.                                                                   |

`v-model:open` (the `open` prop and its `update:open` event) holds whether the menu is open behind the toggler.
Unsupported runtime `expand` and `tag` values fall back to their defaults; the navbar's `expand: 'never'` is not a
sidebar value, because Tabler styles a vertical navbar only with an expand class, and it falls back to `'lg'` too.
Attributes pass through to the root element.

Tabler's `navbar-folded` (the icon rail) and `navbar-floating` are not offered. A folded rail opens its groups as
flyouts that Tabler places only to the right, so they would need a menu's dismissal and placement, not a disclosure.

## With a top navbar

Tabler hides a vertical navbar when the page also has an expanding top navbar as a direct child of `.page` (its
theme setting picks one of the two). To show both, put the [`TNavbar`](./navbar.md) in the page wrapper, through
`TPage`'s `header` slot, as the example above does; a [`TPageHeader`](./page-header.md) goes in the same slot, after
the navbar. The sidebar's default landmark name (`Sidebar`) differs from the
navbar's (`Main`), so the page has two distinct `nav` landmarks.

## Items

Items are [`TNavbar`'s](./navbar.md#items): links, plain text, disabled links and badges behave the same way.

An item with `children` is a group: a button that opens its children's links **in place**, under it in the flow of
the sidebar, as Tabler's vertical navbar shows them. It is a disclosure, not a menu: the button carries
`aria-expanded` and `aria-controls`, Enter and Space toggle it, and while it is open its links are ordinary links in
the page's tab order. The group whose child is active starts open, and a group that becomes active later (a route
change) opens too; a group the user closed stays closed while its section stays current. A disabled parent never opens. Only one level of children renders:
a child's own `children` are ignored, and a child renders its label only.

## Slots

| Slot    | Scope                                      | Meaning                                                                            |
| ------- | ------------------------------------------ | ---------------------------------------------------------------------------------- |
| `brand` | —                                          | The brand, in Tabler's `.navbar-brand`. Absent when not given.                     |
| `icon`  | `{ item }`                                 | An icon for each top-level item, in `.nav-link-icon` ahead of the label.           |
| `item`  | `{ item, active, menu, linkClass, attrs }` | Replaces an item's whole link, for a router link. `menu` is `true` inside a group. |

The `item` slot works as [`TNavbar`'s](./navbar.md#slots) does, router link example included; inside a group, put
`linkClass` on your link so it keeps Tabler's `dropdown-item` look.

## Toggler

Under the `expand` width the sidebar becomes a bar at the top of the page, and its menu folds behind Tabler's toggler,
which opens it with the library's own collapse panel (no Bootstrap JavaScript). From the `expand` width the toggler is
hidden and the menu always shows. `expand: 'always'` renders no toggler. Under the `expand` width a group still opens
in place, inside the open menu.
The toggler's label comes from the locale (`navbarToggle`).

## Variants

```vue
<TSidebar :items="items" dark />
<TSidebar :items="items" end />
<TSidebar :items="items" expand="md" />
```
