---
title: Page
since: '@tabler/core 1.6.0'
---

# Page

`TPage` renders Tabler's page shell: the sidebar and navbar ahead of the page wrapper, a header, the main content and
a footer. Import it and the `PageContainer` and `PageLayout` types from `tabler-vue`.

```vue
<script setup lang="ts">
import { TButton, TPage, TPageHeader } from 'tabler-vue'
</script>

<template>
  <TPage>
    <template #navbar>
      <header class="navbar navbar-expand-md">
        <div class="container-xl"><a class="navbar-brand" href="/">Acme</a></div>
      </header>
    </template>
    <template #header>
      <TPageHeader title="Invoices" :level="1">
        <template #actions><TButton color="primary">Create invoice</TButton></template>
      </TPageHeader>
    </template>
    <div class="card">
      <div class="card-body">Open invoices</div>
    </div>
    <template #footer>
      <nav aria-label="Footer">
        <ul class="list-inline list-inline-dots mb-0">
          <li class="list-inline-item"><a class="link-secondary" href="/help">Help</a></li>
        </ul>
      </nav>
    </template>
  </TPage>
</template>
```

## Props

| Prop        | Type                       | Default | Meaning                                                                    |
| ----------- | -------------------------- | ------- | -------------------------------------------------------------------------- |
| `container` | `'xl' \| 'fluid' \| false` | `'xl'`  | The container around the main content and the footer; `false` leaves none. |
| `centered`  | `boolean`                  | `false` | Centres the main content in the page, for a single card such as sign-in.   |
| `layout`    | `'fluid' \| 'boxed'`       | —       | Tabler's page layout, written on a wrapper around the page.                |

Attributes pass through to the `.page` element, whatever the layout. Unsupported runtime container values fall back to
`'xl'`, and unsupported layouts render no wrapper. A class passed to the page lands on `.page`, which is never the
component's root element: without a layout the component has no single root (the skip link sits beside `.page`), and
with one the wrapper is the root. A parent's scoped styles therefore do not reach that class. Style it with a global
class, or with `:deep()` from an element of the parent's own that holds the page. The page's `w-100` in a layout is
Bootstrap's `!important` width.

## Slots

| Slot      | Scope | Meaning                                                                                                                  |
| --------- | ----- | ------------------------------------------------------------------------------------------------------------------------ |
| `default` | —     | The main content, inside the `<main>` landmark and its container.                                                        |
| `sidebar` | —     | A vertical navbar, first inside `.page`.                                                                                 |
| `navbar`  | —     | The top navbar, ahead of the page wrapper. With a sidebar, use `header` instead ([why](./sidebar.md#with-a-top-navbar)). |
| `header`  | —     | Content above the main landmark, such as a [`TPageHeader`](./page-header.md).                                            |
| `footer`  | —     | Footer content inside Tabler's transparent `.footer`, hidden when printing. Absent when the slot is not given.           |

## Skip link and main landmark

The page starts with Tabler's skip link, hidden until it takes focus. It is the first stop for the Tab key in the page
shell, so put the page at the top of `body` to make it the first in the document. Activating it moves focus to the `<main>` landmark, which carries `tabindex="-1"` so it can take focus. The link reads
the locale's `skipToContent` text (`Skip to main content` by default); override it through the
[configuration provider](../guide/config.md). Each page gives its landmark its own id, and the link's `href` points at it.

Give the page one `h1`, usually through `<TPageHeader :level="1">` in the `header` slot.

## Centered page

```vue
<TPage centered container="fluid">
  <div class="card card-md mx-auto" style="max-width: 24rem">
    <div class="card-body">Sign in</div>
  </div>
</TPage>
```

`centered` adds `.page-center` and drops the page wrapper, so the main content, with its container and `py-4`, sits in
the middle of the page. The page fills only the height its parent gives it: give `html`, `body` and any wrapper a full
height for it to centre in the viewport. On a centered page the header and footer slots render inside the main
landmark, above and below the content, so that footer is not a page-wide footer landmark. The `sidebar` and `navbar`
slots do not render on a centered page.

## Layouts

```vue
<TPage layout="boxed">…</TPage>
```

`layout="fluid"` widens every container in the page to the full width. `layout="boxed"` caps the page at Tabler's boxed
width (1320px) inside Tabler's boxed backdrop. Each writes Tabler's `layout-fluid` or `layout-boxed` class on a `div`
around the skip link and the page, where Tabler's own pages put it on `body`. That wrapper is at least as tall as the
viewport and the page fills it, so the footer stays at the bottom. Without a layout there is no wrapper.

Switching between `fluid` and `boxed` keeps the page's content. Switching between a layout and none adds or removes the
wrapper, which re-creates the content of every slot, so set `layout` once rather than toggling it.
