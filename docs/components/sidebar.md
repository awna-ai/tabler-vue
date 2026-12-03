---
title: Sidebar
since: '@tabler/core 1.6.0'
---

# Sidebar

`TSidebar` renders Tabler's vertical navbar: a brand and a column of links down the side of the page, which folds
behind a toggler on narrow screens, with groups for items with children. It accepts `TNavItem` entries as
[`TNavbar`](./navbar.md) does, plus section headings. Import it and the `TNavItem`, `TSidebarHeading`,
`TSidebarEntry` and `SidebarExpand` types from `tabler-vue`. It fills
[`TPage`](./page.md)'s `sidebar` slot, and from the `expand` width the page pads its body by the sidebar's width.

<Demo name="sidebar" wide />

<<< @/examples/sidebar.vue

## Props

| Prop     | Type                                                | Default   | Meaning                                                                             |
| -------- | --------------------------------------------------- | --------- | ----------------------------------------------------------------------------------- |
| `items`  | `readonly TSidebarEntry[]`                          | `[]`      | The menu's entries, in order.                                                       |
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

## Section headings

Mix headings and nav items in a `TSidebarEntry` list. Each `key` must be unique among the entries.

```ts
import type { TSidebarEntry } from 'tabler-vue'

const items: TSidebarEntry[] = [
  { key: 'overview', heading: 'Overview' },
  { key: 'home', label: 'Home', href: '/' },
  { key: 'components', heading: 'Components' },
  { key: 'buttons', label: 'Buttons', href: '/buttons' },
]
```

A heading renders as `<li class="nav-section-title">Overview</li>` directly in `ul.navbar-nav`, in entry order.
It is text only: markup stays text, with no link, icon or slot. Headings belong to `TSidebar` only;
Tabler hides this class in a horizontal `TNavbar`, whose items remain `TNavItem[]`.

## Slots

| Slot     | Scope                                      | Meaning                                                                                      |
| -------- | ------------------------------------------ | -------------------------------------------------------------------------------------------- |
| `brand`  | —                                          | The brand, in Tabler's `.navbar-brand`. Absent when not given.                               |
| `footer` | —                                          | A user menu inside `.navbar-footer > .navbar-nav > .nav-item.dropup`. Absent when not given. |
| `icon`   | `{ item }`                                 | An icon for each top-level item, in `.nav-link-icon` ahead of the label.                     |
| `item`   | `{ item, active, menu, linkClass, attrs }` | Replaces an item's whole link, for a router link. `menu` is `true` inside a group.           |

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

## Footer user menu

The `footer` slot sits after the brand and before the collapsible menu in the DOM. Tabler puts it at the foot
of the column from the `expand` width, including `expand="always"` (supported by Tabler 1.6.0). Under the `expand`
width only the avatar shows, in the top bar, while the name and role are hidden, and the menu flips below when there
is no room above. The portalled menu takes the page's theme, so a dark sidebar on a light page has a light menu.

```vue
<script setup lang="ts">
import { TSidebar, TAvatar, TDropdown, TDropdownItem, TDropdownDivider } from 'tabler-vue'
</script>

<template>
  <TSidebar :items="[{ key: 'home', label: 'Home', href: '/' }]">
    <template #brand><a href="/">Acme</a></template>
    <template #footer>
      <TDropdown side="top">
        <template #trigger>
          <button type="button" class="nav-link">
            <TAvatar size="sm" initials="AL" />
            <div class="nav-link-title">
              Alex Lee
              <div class="small text-secondary">Member</div>
            </div>
          </button>
        </template>
        <TDropdownItem>Profile</TDropdownItem>
        <TDropdownItem>Settings</TDropdownItem>
        <TDropdownDivider />
        <TDropdownItem>Sign out</TDropdownItem>
      </TDropdown>
    </template>
  </TSidebar>
</template>
```

The slot supplies the trigger, avatar, name and menu; the sidebar supplies only the footer, list and dropup wrappers.
The button's visible name and role are its accessible name. Tabler's demo also gives the trigger
`aria-label="Open user menu"`; leave that out, because a name that does not contain the visible text fails WCAG's
_label in name_. Under the `expand` width the name and role are hidden, so the avatar names the button.

## Color contrast

Tabler's theme decides contrast; the component adds no color of its own. Measured with axe-core against
`@tabler/core` 1.7.5's default theme at default font sizes, a section heading (Tabler's secondary color on the
sidebar's white background) and the footer avatar's initials fall just below WCAG AA's 4.5:1 contrast requirement for
normal text in the light theme; the footer avatar's initials also fall just below 4.5:1 while the footer menu is open
(Tabler's open-trigger background; measured 4.37:1 in a `dark` sidebar). A project needing WCAG AA
should check its own theme's colors.
