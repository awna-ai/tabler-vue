---
title: Placeholder
since: '@tabler/core 1.6.0'
---

# Placeholder

Import `TPlaceholder` from `tabler-vue`.

```vue
<section aria-busy="true">
  <TSpinner label="Loading projects" />
  <p>
    <TPlaceholder :width="7" animation="glow" />
    <TPlaceholder :width="4" animation="glow" />
    <TPlaceholder :width="6" animation="glow" />
  </p>
</section>
```

## Props

| Prop        | Type                   | Default | Meaning                                                   |
| ----------- | ---------------------- | ------- | --------------------------------------------------------- |
| `width`     | `PlaceholderWidth`     | `12`    | Integer column count from 1 to 12; invalid values use 12. |
| `size`      | `PlaceholderSize`      | `'md'`  | `'xs'`, `'sm'`, `'md'`, or `'lg'`; invalid values use md. |
| `color`     | `TablerColor`          | —       | Background colour; invalid values add no colour class.    |
| `animation` | `PlaceholderAnimation` | —       | `'glow'` or `'wave'`; unset or invalid values are static. |

The root is an inline `span` holding one `span.placeholder`. The animation class goes on the wrapper: glow needs an ancestor, while wave animates the element carrying the class. Width is a percentage of the nearest block. Several placeholders on one line sit side by side like words.

## Slots, events and attributes

There are no slots or component events. Native attributes pass through to the wrapper `span`.

## Accessibility

Placeholders are hidden from screen readers through `aria-hidden="true"`. The loading region needs `aria-busy="true"` and a status message, such as a `TSpinner`. `TAsyncState` supplies both the busy state and a status message. Tabler stops glow and wave under reduced motion.

## Color contrast

Placeholders contain no text and are hidden from assistive technology. Browser specs run axe on inline glow and wave examples in both themes; this does not measure skeleton-to-surface graphical contrast. Check your theme's loading indicators.
