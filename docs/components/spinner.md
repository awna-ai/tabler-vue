---
title: Spinner
since: '@tabler/core 1.6.0'
---

# Spinner

Import `TSpinner` from `tabler-vue`.

```vue
<section aria-busy="true">
  <TSpinner label="Loading projects" />
</section>
<TButton><TSpinner size="sm" decorative /> Save</TButton>
```

## Props

| Prop         | Type             | Default          | Meaning                                                                 |
| ------------ | ---------------- | ---------------- | ----------------------------------------------------------------------- |
| `variant`    | `SpinnerVariant` | `'border'`       | `'border'` ring or `'grow'` disc; invalid values use border.            |
| `size`       | `SpinnerSize`    | `'md'`           | `'sm'` adds the small variant class; other values keep the normal size. |
| `color`      | `TablerColor`    | —                | Text colour inherited by the spinner; invalid values add no class.      |
| `label`      | `string`         | `locale.loading` | Trimmed status text; blank or non-string values use the locale.         |
| `decorative` | `boolean`        | `false`          | Hides the spinner and removes its status role and label.                |

## Slots, events and attributes

There are no slots or component events. Native attributes pass through to the root `span`.

## Accessibility

A spinner has `role="status"` and visually hidden text, defaulting to `locale.loading`. Also set `aria-busy="true"` on the region being loaded. Use `decorative` inside a button or beside visible “Loading” text so the action or status is not named twice. Decorative spinners have `aria-hidden="true"` and no role or hidden text.

Tabler's CSS slows both variants under reduced motion.

## Color contrast

The spinner uses Tabler's current text colour. Browser specs enable axe's contrast rule for the default spinner, a small coloured grow spinner, and a decorative spinner inside a text button in both themes. They do not measure every palette colour's visibility against every surface. Check your own theme.
