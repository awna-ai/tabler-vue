---
title: Empty
since: '@tabler/core 1.6.0'
---

# Empty

Import `TEmpty` from `tabler-vue`.

```vue
<TEmpty title="No projects yet" subtitle="Create a project" bordered>
  <template #illustration>
    <svg role="img" aria-label="Empty folder" viewBox="0 0 24 24" width="24" height="24">
      <circle cx="12" cy="12" r="6" />
    </svg>
  </template>
  <template #action><TButton>Create project</TButton></template>
</TEmpty>
```

## Props

| Prop       | Type      | Default            | Meaning                                                    |
| ---------- | --------- | ------------------ | ---------------------------------------------------------- |
| `title`    | `string`  | `locale.noResults` | Trimmed title; blank or non-string values use the locale.  |
| `subtitle` | `string`  | —                  | Optional trimmed explanation; blank values render nothing. |
| `header`   | `string`  | —                  | Optional trimmed large header, such as `'404'`.            |
| `bordered` | `boolean` | `false`            | Adds Tabler's border and radius.                           |

## Slots, events and attributes

Slots render in this order: `header`, `icon`, `illustration`, `title`, `subtitle`, `action`. The header, title and subtitle slots replace their prop text. The title paragraph always exists; other wrappers appear only for non-blank text or a given slot. The action is last. There is no default slot and no component event. Native attributes pass through to the root `div`.

## Accessibility

The icon is decorative and hidden from screen readers. The illustration wrapper is not hidden, so a consumer's image keeps its `alt` text. No illustration ships with the library: Tabler's illustrations are commercially licensed. Pass your own image or SVG in `illustration`, with `alt` text for a meaningful image or an accessible name for a meaningful SVG.

The default title uses `locale.noResults` (`'No results'`). Describe the situation in the title and offer an appropriate action when there is one.

## Color contrast

Tabler's theme controls the text colours. Browser specs enable axe's contrast rule for a block with title, subtitle and action, and a bordered block with a named SVG illustration, in both light and dark themes. They do not measure every consumer illustration or theme. Check your own content.
