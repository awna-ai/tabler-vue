---
title: Navbar
since: '@tabler/core 1.6.0'
---

# Navbar

`TNavbar` renders Tabler's top navbar: a brand, a menu of links that folds behind a toggler on narrow screens, menus
for items with children, and an end slot for the user menu. Import it and the `TNavItem` and `NavbarExpand` types from
`tabler-vue`. It fills [`TPage`](./page.md)'s `navbar` slot.

<Demo name="navbar" wide phone />

<<< @/examples/navbar.vue

## Props

| Prop          | Type                                                           | Default    | Meaning                                                                                                                                           |
| ------------- | -------------------------------------------------------------- | ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| `items`       | `readonly TNavItem[]`                                          | `[]`       | The menu's entries, in order.                                                                                                                     |
| `expand`      | `'sm' \| 'md' \| 'lg' \| 'xl' \| 'xxl' \| 'always' \| 'never'` | `'md'`     | The width from which the menu shows in the bar instead of behind the toggler.                                                                     |
| `stacked`     | `boolean`                                                      | `false`    | Renders Tabler's two-row header: the toggler, brand and `end` slot in a top bar, and the menu in a bar under it. The toggler opens the lower bar. |
| `dark`        | `boolean`                                                      | `false`    | Writes `data-bs-theme="dark"` on the navbar, whatever the page's theme.                                                                           |
| `sticky`      | `boolean`                                                      | `false`    | Adds `sticky-top`, so the navbar stays at the top as the page scrolls.                                                                            |
| `transparent` | `boolean`                                                      | `false`    | Adds `navbar-transparent`: no background and no border.                                                                                           |
| `overlap`     | `boolean`                                                      | `false`    | Adds `navbar-overlap`: a band in the bar's own colour runs under the page body.                                                                   |
| `container`   | `'xl' \| 'fluid' \| false`                                     | `'xl'`     | The container inside the navbar; `false` leaves none.                                                                                             |
| `label`       | `string`                                                       | locale     | The name of the menu's `nav` landmark (`Main` by default).                                                                                        |
| `tag`         | `'header' \| 'div'`                                            | `'header'` | The root element. Use `div` when the page already has a `header` landmark.                                                                        |

`v-model:open` holds whether the menu is open behind the toggler. Unsupported runtime `expand`, `container` and `tag`
values fall back to their defaults. Attributes pass through to the root element.

## Items

Each `TNavItem` has a `key` (unique among its siblings), a `label`, and optionally an `href`, `active`, `disabled`, a
`badge` (`{ label, color? }`, a small [`TBadge`](./badge.md)) and `children`.

- An item with an `href` is a link; one with neither an `href` nor children is plain text.
- The active item carries `aria-current="page"`, and its `li` carries Tabler's `active` class.
- A disabled item is a link with no `href`, out of the tab order, with `aria-disabled="true"`.
- An item with `children` is a button that opens a [dropdown](./dropdown.md) of its children's links. Arrow keys move
  through the menu and Escape closes it and returns focus to the button. The parent's `li` is `active` when the parent
  or any child is active. Only one level of children renders: a child's own `children` are ignored. A child renders
  its label and its `badge` (at the item's end, as Tabler's menus show it); the `icon` slot shows on items in the bar.

Labels render as text, never as HTML.

## Slots

| Slot    | Scope                                      | Meaning                                                                                                    |
| ------- | ------------------------------------------ | ---------------------------------------------------------------------------------------------------------- |
| `brand` | —                                          | The brand, in Tabler's `.navbar-brand`. Absent when not given.                                             |
| `end`   | —                                          | The user menu, in a `.navbar-nav` that sits after the menu from the `expand` width. Absent when not given. |
| `icon`  | `{ item }`                                 | An icon for each item in the bar, in `.nav-link-icon` ahead of the label.                                  |
| `item`  | `{ item, active, menu, linkClass, attrs }` | Replaces an item's whole link, for a router link. `menu` is `true` inside a dropdown.                      |

```vue
<TNavbar :items="items">
  <template #item="{ item, linkClass, attrs }">
    <RouterLink
      v-if="item.href && !item.disabled"
      :to="item.href"
      :class="linkClass"
      :aria-current="item.active ? 'page' : undefined"
    >
      <span class="nav-link-title">{{ item.label }}</span>
    </RouterLink>
    <a v-else-if="item.disabled" :class="linkClass" v-bind="attrs">
      <span class="nav-link-title">{{ item.label }}</span>
    </a>
    <span v-else :class="linkClass"><span class="nav-link-title">{{ item.label }}</span></span>
  </template>
</TNavbar>
```

The slot replaces the link with everything in it: in the bar that is the icon, the `.nav-link-title` and the badge,
so render the ones you want. In a menu the slot replaces the label and the badge too. Put `linkClass` on your link.
`attrs` holds what the navbar puts on its own link: the
`href` and `aria-current="page"` for the active item, or `aria-disabled="true"` and `tabindex="-1"` with no `href`
for a disabled one. A disabled item must not keep a working link, so render it without `to` or `href`, as above.
`RouterLink` sets `aria-current` itself only on the exact active route, so the example binds it from `item.active`, which also marks a section whose child route is open. Inside a dropdown the slot must render one element,
which takes the menu item's keyboard handling.

## Dropdown theme

A parent's dropdown opens in the overlay layer at the end of the page, outside the navbar, so it takes the page's
theme: a `dark` navbar on a light page opens a light menu, where Tabler's own markup opens a dark one.

## Toggler

Under the `expand` width the menu folds behind Tabler's `.navbar-toggler`. The toggler names the menu it controls
(`aria-controls`) and says whether it is open (`aria-expanded`); its label is the locale's `navbarToggle`
(`Toggle navigation`). The menu opens with the library's own collapse, without Bootstrap's JavaScript. From the
`expand` width Tabler's CSS shows the menu in the bar and hides the toggler. `expand="always"` renders no toggler, and
`expand="never"` keeps it at every width. While the toggler is hidden, a change of `v-model:open` (an app closing the
menu on a route change) leaves the menu in the bar at rest, with no height animation.

## Two-row header

Set `stacked` to put the toggler, brand and `end` slot in a top bar, with the menu in a bar under it:

```vue
<TNavbar :items="items" stacked>
  <template #brand><a href="/">Acme</a></template>
  <template #end><a class="nav-link" href="/account">Account</a></template>
</TNavbar>
```

The two rows follow Tabler's layout (the containers and menu items are abbreviated here):

```html
<div>
  <header class="navbar navbar-expand-md">…toggler, brand and end…</header>
  <div class="navbar-expand-md">
    <div class="collapse navbar-collapse">
      <div class="navbar">…nav and menu items…</div>
    </div>
  </div>
</div>
```

The top bar's toggler folds the lower bar under the `expand` width. Both rows share `v-model:open`.
`dark` darkens both bars, `sticky` keeps both at the top, `transparent` clears both, and `overlap` draws its band
from the top bar. The root is a `div` that receives attributes; `tag` chooses the top bar's element.
`container` applies inside both bars.

## Variants

```vue
<TNavbar :items="items" dark sticky />
<TNavbar :items="items" transparent />
<TNavbar :items="items" overlap />
<TNavbar :items="items" expand="lg" />
```
