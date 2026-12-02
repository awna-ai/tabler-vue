# Badge

since: @tabler/core 1.6.0

`TBadge` renders a span with a text label in its default slot. Import Tabler's stylesheet in your application.

```vue
<script setup lang="ts">
import { TBadge } from 'tabler-vue'
</script>

<template>
  <TBadge color="primary" variant="light" shape="pill">Ready</TBadge>
</template>
```

| Prop      | Type                              | Default   | Meaning                                                                                                                     |
| --------- | --------------------------------- | --------- | --------------------------------------------------------------------------------------------------------------------------- |
| `color`   | `TablerColor`                     | Unset     | The badge color.                                                                                                            |
| `variant` | `'solid' \| 'light' \| 'outline'` | `'solid'` | Solid uses a background and its foreground color; light uses a tinted background; outline uses an outline and colored text. |
| `size`    | `'sm' \| 'md' \| 'lg'`            | `'md'`    | Medium adds no size class.                                                                                                  |
| `shape`   | `'pill'`                          | Unset     | Rounds the badge into a pill.                                                                                               |

With no color, solid and light add no color classes; outline still adds `badge-outline`. Attributes pass through to the span.

## Color contrast

Tabler's theme decides contrast; the component adds no color of its own. Measured with axe-core against `@tabler/core` 1.7.5's default theme at default font sizes, solid, light, and outline badges fall below WCAG AA's 4.5:1 contrast requirement for normal text in several colors:

- Light theme: solid and outline badges fall below in `success`, `info`, `warning`, `azure`, `orange`, `yellow`, `lime`, `green`, `teal`, `cyan`, `danger`, `red`, and `pink`. Outline badges also fall below in `light`, which equals the light page background (1:1) and is reported as incomplete by axe-core. Light badges fall below in every color except `dark`.
- Dark theme: solid badges fall below in `success`, `info`, `warning`, `azure`, `orange`, `yellow`, `lime`, `green`, `teal`, `cyan`, `danger`, `red`, `pink`, `secondary`, and `muted`. Light and outline badges fall below in `primary`, `blue`, `indigo`, `purple`, `danger`, `red`, `pink`, and `dark`.

A project needing WCAG AA should check its own theme's colors.

For WCAG AA contrast in both light and dark themes, import `tabler-vue/extras.css` after Tabler's stylesheet and add `tv-contrast-aa` to `<html>` or a container. Both the import and the class are required. It follows the light or dark color scheme Tabler gives each region, so nested themes and Tabler's dark navbars get the matching values. In the light theme, it uses darker fills and text for the colors that fell below AA, and gray text for `light` on the page. In the dark theme, it uses dark text on the fills, with lighter fills where a color needed them, and light gray text for `dark` on the page. The page text adjustment applies to outline and light badges.

It recolors every Tabler component inside the scope that reads those palette colors, including components outside tabler-vue. Values Tabler works out once on the page root, such as the link color and the active background, keep Tabler's primary when the class is on a container instead of `<html>`. The AA mode sets its own values for the palette colors, including a custom theme primary set on `<html>` or above the class. A region inside the scope with its own `data-bs-theme-primary` keeps that primary, and the AA mode does not check it. It is measured on the page, card and Tabler's tinted surface. Other tinted backgrounds, such as alerts and active list items, are the project's to check.

```js
import '@tabler/core/dist/css/tabler.min.css'
import 'tabler-vue/extras.css'

document.documentElement.classList.add('tv-contrast-aa')
```
