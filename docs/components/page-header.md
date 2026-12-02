---
title: Page header
since: '@tabler/core 1.6.0'
---

# Page header

`TPageHeader` renders Tabler's page heading and optional actions. Import it and the `PageHeaderContainer` and `PageHeaderLevel` types from `tabler-vue`.

## Props

| Prop        | Type                       | Default  | Meaning                                             |
| ----------- | -------------------------- | -------- | --------------------------------------------------- |
| `title`     | `string`                   | Required | The heading text.                                   |
| `pretitle`  | `string`                   | —        | Optional text above the heading.                    |
| `subtitle`  | `string`                   | —        | Optional text below the heading.                    |
| `container` | `'xl' \| 'fluid' \| false` | `'xl'`   | The inner container; `false` leaves a bare wrapper. |
| `level`     | `1 \| 2 \| 3`              | `2`      | The heading level.                                  |

Attributes pass through to the root `.page-header`. Unsupported runtime container values fall back to `'xl'`; unsupported heading levels fall back to `2`.

## Slots

| Slot         | Scope | Meaning                                                                                                             |
| ------------ | ----- | ------------------------------------------------------------------------------------------------------------------- |
| `pretitle`   | —     | Replaces the pretitle prop.                                                                                         |
| `title-end`  | —     | Content inside the heading after its title text, such as a badge; it becomes part of the heading's accessible name. |
| `subtitle`   | —     | Replaces the subtitle prop.                                                                                         |
| `actions`    | —     | Actions inside a `.btn-list`, hidden when printing.                                                                 |
| `breadcrumb` | —     | Breadcrumb content inside a labelled navigation element.                                                            |

The pretitle, subtitle, breadcrumb and actions wrappers appear only when their prop or slot is supplied.

## Heading and layout

```vue
<TPageHeader title="Invoices" pretitle="Overview" subtitle="Open invoices" :level="1">
  <template #actions>
    <TButton>Create invoice</TButton>
  </template>
</TPageHeader>
```

The default heading is `h2`, matching Tabler's markup. Pass `:level="1"` when this is the page's main heading and there is no other `h1`. Use `3` when the surrounding heading hierarchy calls for it.

Actions take their own row below the title on viewports narrower than 768px. From 768px up, they sit beside the title at the end of the row. Long titles wrap, including long words without spaces.

Pass `:container="false"` when the header is already inside a container. This leaves the inner `div` without a class attribute. Use `container="fluid"` for a full-width container.

## Breadcrumb

```vue
<TPageHeader title="Invoices">
  <template #breadcrumb>
    <ol class="breadcrumb">
      <li class="breadcrumb-item"><a href="/">Home</a></li>
      <li class="breadcrumb-item" aria-current="page">Invoices</li>
    </ol>
  </template>
</TPageHeader>
```

Supply an `<ol class="breadcrumb">` through the slot. The component wraps it in a `<nav>` labelled with the locale's `breadcrumb` text (`Breadcrumb` by default), before the heading. Override the label through the [configuration provider](../guide/config.md).
