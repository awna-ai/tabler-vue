---
title: Breadcrumb
since: '@tabler/core 1.6.0'
---

# Breadcrumb

`TBreadcrumb` renders a navigation trail. Import `TBreadcrumb`, `BreadcrumbItem` and `BreadcrumbSeparator` from `tabler-vue`.

```vue
<TBreadcrumb
  :items="[
    { label: 'Home', href: '/' },
    { label: 'Library', href: '/library' },
    { label: 'Data', href: '/data' },
  ]"
  separator="arrows"
/>
```

## Props

| Prop        | Type                        | Default   | Meaning                                                                         |
| ----------- | --------------------------- | --------- | ------------------------------------------------------------------------------- |
| `items`     | `readonly BreadcrumbItem[]` | Required  | Each item has `label: string`, optional `href: string` and `disabled: boolean`. |
| `separator` | `BreadcrumbSeparator`       | `'slash'` | `'slash'`, `'dots'`, `'arrows'` or `'bullets'`.                                 |
| `muted`     | `boolean`                   | `false`   | Uses secondary-coloured links.                                                  |
| `label`     | `string`                    | Locale    | Names the `nav`; unused when `nav` is `false`.                                  |
| `nav`       | `boolean`                   | `true`    | Wraps the ordered list in a labelled `nav`.                                     |

An empty item array renders nothing. Invalid runtime separators use the default slash.

## Slots

The `item` slot receives `{ item: BreadcrumbItem, index: number, current: boolean }` and replaces an item's contents, for example with a router link. The component retains each `li`, its classes and `aria-current`. There is no default slot or component event. Slot authors must preserve the current and disabled items' non-interactive behaviour.

```vue
<TBreadcrumb :items="items">
  <template #item="{ item, current }">
    <RouterLink v-if="item.href && !current && !item.disabled" :to="item.href">{{ item.label }}</RouterLink>
    <span v-else>{{ item.label }}</span>
  </template>
</TBreadcrumb>
```

## Page header

`TPageHeader` already supplies a labelled navigation landmark. Set `nav` to `false` inside its breadcrumb slot to keep a single landmark.

```vue
<TPageHeader title="Data">
  <template #breadcrumb>
    <TBreadcrumb :items="items" :nav="false" />
  </template>
</TPageHeader>
```

## Accessibility

The last item has `aria-current="page"`, the `active` class and text instead of a link, even if it has an `href`. Disabled preceding items also render text. A blank or omitted landmark label uses the `breadcrumb` locale key, English default `Breadcrumb`. Configure it with `provideTablerVue({ locale })` or `TConfigProvider`.
