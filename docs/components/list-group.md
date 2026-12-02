---
title: List group
since: '@tabler/core 1.6.0'
---

# List group

Import `TListGroup` and `TListGroupItem` from `tabler-vue`.

```vue
<TListGroup flush hoverable>
  <TListGroupItem active>Home</TListGroupItem>
  <TListGroupItem as="a" href="/library">Library</TListGroupItem>
  <TListGroupItem as="button" disabled>Data</TListGroupItem>
</TListGroup>
```

## Props

| Component        | Prop        | Type                              | Default    | Meaning                                                         |
| ---------------- | ----------- | --------------------------------- | ---------- | --------------------------------------------------------------- |
| `TListGroup`     | `flush`     | `boolean`                         | `false`    | Removes the outer border and radius.                            |
| `TListGroup`     | `hoverable` | `boolean`                         | `false`    | Adds the group hover treatment.                                 |
| `TListGroupItem` | `as`        | `'div' \| 'a' \| 'button'`        | `'div'`    | Selects the item element. Links and buttons get action styling. |
| `TListGroupItem` | `active`    | `boolean`                         | `false`    | Adds the active state and `aria-current="true"`.                |
| `TListGroupItem` | `disabled`  | `boolean`                         | `false`    | Adds the disabled state and semantics for the selected element. |
| `TListGroupItem` | `color`     | `TablerColor`                     | —          | Tints the whole item. Invalid runtime colours add no class.     |
| `TListGroupItem` | `type`      | `'button' \| 'submit' \| 'reset'` | `'button'` | Native button type; only emitted for buttons.                   |

## Slots and attributes

Both components have a default slot and no component events. Items stay direct children of the group. `href`, native event listeners and other attributes pass through to the item element, except that disabled links drop click listeners and prevent clicks. No additional item content wrappers or newer list-group classes are emitted.

## Accessibility

The group and its default items are `div` elements; they do not claim semantic list roles. Use links for navigation and buttons for actions. Active items expose `aria-current="true"`. Disabled buttons use the native `disabled` attribute. Disabled links use `aria-disabled="true"`, `tabindex="-1"`, discard consumer click listeners and prevent navigation and propagation. Disabled div items expose `aria-disabled="true"`; keep their slot content non-interactive because that attribute does not disable descendants.
