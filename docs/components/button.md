# Button

since: @tabler/core 1.6.0

`TButton` renders a native button by default, or an anchor with `as="a"`. Import Tabler's stylesheet in your application.

```vue
<script setup lang="ts">
import { TButton } from 'tabler-vue'
</script>

<template>
  <TButton color="primary" variant="outline" size="sm">Save</TButton>
</template>
```

| Prop       | Type                              | Default    | Meaning                                                        |
| ---------- | --------------------------------- | ---------- | -------------------------------------------------------------- |
| `as`       | `'button' \| 'a'`                 | `'button'` | The rendered element.                                          |
| `color`    | `TablerColor`                     | Unset      | The color; unset renders a bare button.                        |
| `variant`  | `'solid' \| 'outline' \| 'ghost'` | `'solid'`  | The color treatment; adds no class without a color.            |
| `size`     | `'sm' \| 'md' \| 'lg'`            | `'md'`     | Medium adds no size class.                                     |
| `shape`    | `'pill' \| 'square'`              | Unset      | The button shape.                                              |
| `loading`  | `boolean`                         | `false`    | Adds the loading class, sets `aria-busy`, and disables clicks. |
| `disabled` | `boolean`                         | `false`    | Disables the button or link.                                   |
| `type`     | `'button' \| 'submit' \| 'reset'` | `'button'` | Rendered only on a button.                                     |

The default slot supplies the label. Attributes such as `href`, `aria-label`, and event listeners pass through to the element.

A disabled or loading anchor retains its `href`, gets `aria-disabled="true"` and `tabindex="-1"`, and prevents clicks before consumer click listeners run. The click handler does not remove the destination from the browser's context menu or prevent opening it in a new tab that way. A middle click is stopped only by Tabler's `.btn.disabled { pointer-events: none }`, not by a script handler. Use a native button for an action that must be unavailable.

## Color contrast

Tabler's theme decides contrast; the component adds no color of its own. Figures below were measured with axe-core against `@tabler/core` 1.7.5's default theme at default font sizes.

Solid buttons draw a white gradient over their flat color, which axe-core cannot measure and reports as incomplete. Their flat color pairs are the solid badges' pairs, which fall below WCAG AA's 4.5:1 contrast requirement for normal text in `success`, `info`, `warning`, `azure`, `orange`, `yellow`, `lime`, `green`, `teal`, `cyan`, `danger`, `red` and `pink` (plus `secondary` and `muted` in the dark theme). That is the best case: the gradient lowers contrast further for every color with light text, so colors close to 4.5:1 on the flat pair, such as `primary`, `blue`, `indigo`, `purple`, `secondary` and `muted`, can also fall below it. Check solid buttons in your own theme before relying on them for AA.

Outline and ghost buttons have no gradient. They fall below 4.5:1 in these colors:

- Light theme: `success`, `info`, `warning`, `azure`, `orange`, `yellow`, `lime`, `green`, `teal`, `cyan`, `danger`, `red`, `pink`, and `light`. The `light` color equals the light page background (1:1), which axe-core reports as incomplete.
- Dark theme: `primary`, `blue`, `indigo`, `purple`, `danger`, `red`, `pink`, and `dark`.

A project needing WCAG AA should check its own theme's colors.

For WCAG AA contrast in both light and dark themes, import `tabler-vue/extras.css` after Tabler's stylesheet and add `tv-contrast-aa` to `<html>` or a container. Both the import and the class are required. It follows the light or dark color scheme Tabler gives each region, so nested themes and Tabler's dark navbars get the matching values. In the light theme, it uses darker fills and text for the colors that fell below AA, and gray text for `light` on the page. In the dark theme, it uses dark text on the fills, with lighter fills where a color needed them, and light gray text for `dark` on the page. The page text adjustment applies to outline and ghost buttons.

It recolors every Tabler component inside the scope that reads those palette colors, including components outside tabler-vue. Values Tabler works out once on the page root, such as the link color and the active background, keep Tabler's primary when the class is on a container instead of `<html>`. The AA mode sets its own values for the palette colors, including a custom theme primary set on `<html>` or above the class. A region inside the scope with its own `data-bs-theme-primary` keeps that primary, and the AA mode does not check it. It is measured on the page, card and Tabler's tinted surface. Other tinted backgrounds, such as alerts and active list items, are the project's to check.

```js
import '@tabler/core/dist/css/tabler.min.css'
import 'tabler-vue/extras.css'

document.documentElement.classList.add('tv-contrast-aa')
```
