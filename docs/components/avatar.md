---
title: Avatar
since: '@tabler/core 1.6.0'
---

# Avatar

Import `TAvatar`, `TAvatarList`, `AvatarSize` and `AvatarShape` from `tabler-vue`. Images come only through `src`; the library ships no images. This example uses a tiny original SVG square.

```vue
<script setup lang="ts">
import { TAvatar, TAvatarList } from 'tabler-vue'

const image =
  'data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" width="1" height="1"%3E%3Cpath fill="navy" d="M0 0h1v1H0z"/%3E%3C/svg%3E'
</script>

<template>
  <TAvatar :src="image" label="Ana Lopez, online" status="success" />
  <TAvatar as="a" href="/people/1" initials="AL" label="Ana Lopez" />
  <TAvatarList stacked size="sm" :overflow="8">
    <TAvatar initials="AL" size="sm" />
    <TAvatar initials="BM" size="sm" shape="square" />
  </TAvatarList>
</template>
```

## Props

| Component     | Prop       | Type            | Default    | Meaning                                                                  |
| ------------- | ---------- | --------------- | ---------- | ------------------------------------------------------------------------ |
| `TAvatar`     | `as`       | `'span' \| 'a'` | `'span'`   | Root element.                                                            |
| `TAvatar`     | `src`      | `string`        | —          | Background image source; blank or non-string values add no style.        |
| `TAvatar`     | `initials` | `string`        | —          | Trimmed text when there is no image or default slot.                     |
| `TAvatar`     | `label`    | `string`        | —          | Trimmed accessible name.                                                 |
| `TAvatar`     | `size`     | `AvatarSize`    | —          | Explicit size; omit it to follow the list's size.                        |
| `TAvatar`     | `shape`    | `AvatarShape`   | `'circle'` | `'circle'` or `'square'`.                                                |
| `TAvatar`     | `status`   | `TablerColor`   | —          | Decorative status badge colour.                                          |
| `TAvatarList` | `stacked`  | `boolean`       | `false`    | Overlaps avatars.                                                        |
| `TAvatarList` | `size`     | `AvatarSize`    | —          | Width and height for avatars without their own size.                     |
| `TAvatarList` | `overflow` | `number`        | —          | Finite numbers at least 1 add a last avatar, rounded down, such as `+8`. |

In a list of any size other than `md`, set `size` on each avatar too so initials, icons and the status dot scale with it.

Tabler's default avatar radius is already round. Any runtime `as` other than `'a'` renders a span. Invalid sizes add no class, invalid shapes fall back to circle, and invalid status colours render no badge. Initials appear upper case through Tabler's CSS. An image suppresses initials, while a default slot still renders over an image.

| Size  | Width and height                          |
| ----- | ----------------------------------------- |
| `xxs` | 1rem (16px at the default root font size) |
| `xs`  | 1.25rem (20px)                            |
| `sm`  | 2rem (32px)                               |
| `md`  | 2.5rem (40px)                             |
| `lg`  | 3rem (48px)                               |
| `xl`  | 5rem (80px)                               |
| `2xl` | 7rem (112px)                              |

An unsized avatar outside a sized list is 2.5rem. The overflow avatar is always round and follows only the list's size. Its accessible name uses the configurable `avatarOverflow` locale string, `'{count} more'` by default.

## Slots, events and attributes

`TAvatar`'s default slot replaces initials and can hold an icon with `class="icon"`. `TAvatarList`'s default slot holds avatars before the optional overflow avatar. Native attributes, including `href`, `id`, `data-*` and `aria-*`, pass through to each root. Neither component emits component events.

## Accessibility

Give `label` to every image avatar and every avatar that is a link, using the person's name. Include status meaning too, such as `"Ana Lopez, online"`: the badge is hidden from screen readers. On a plain avatar, the label is the image name and the span receives `role="img"`. On a link, the label is added as visually hidden text after the visible initials or slot content, so the link's name starts with what is shown; the anchor keeps its link role and has no `aria-label`. A blank or non-string label adds neither a role nor a label. The overflow avatar has an image role and a locale-based name. On a link, do not repeat the label in slot text, because its accessible name would read it twice.

## Color contrast

Tabler's theme decides contrast; the component adds no color of its own. Measured with axe-core against `@tabler/core` 1.7.5's default theme at default font sizes, initials text (Tabler's secondary color on the avatar fill) falls below WCAG AA's 4.5:1 contrast requirement for normal text in the light theme and meets it in the dark theme.

A project needing WCAG AA should check its own theme's colors.
