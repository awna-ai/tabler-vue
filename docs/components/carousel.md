---
title: Carousel
since: '@tabler/core 1.6.0'
---

# Carousel

Import `TCarousel`, and the types `TCarouselSlide` and `CarouselIndicators`, from `tabler-vue`. Pass the slides as
data: each one shows its image (`src`, with `alt`) and an optional caption (`title`, `caption`). Images come only
through `src` and `thumbnail`; the library ships no images, and the URL scheme of each one is the app's responsibility,
as for an avatar's `src`.

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { TCarousel, type TCarouselSlide } from 'tabler-vue'

const slide = ref(0)
const slides: TCarouselSlide[] = [
  { src: '/photos/lake.jpg', alt: 'A lake at dawn', title: 'Dawn', caption: 'The first light on the water' },
  { src: '/photos/hills.jpg', alt: 'Green hills' },
  { src: '/photos/city.jpg', alt: 'A city at night', thumbnail: '/photos/city-small.jpg' },
]
</script>

<template>
  <TCarousel v-model="slide" :slides="slides" label="Trip photos" indicators="thumb" />
</template>
```

## Props

| Prop                 | Type                                    | Default    | Meaning                                                                                 |
| -------------------- | --------------------------------------- | ---------- | --------------------------------------------------------------------------------------- |
| `slides`             | `readonly TCarouselSlide[]`             | —          | The slides, in order.                                                                   |
| `v-model`            | `number`                                | `0`        | The shown slide. An out-of-range value shows the nearest slide and is not written back. |
| `label`              | `string`                                | `Carousel` | The carousel's accessible name (from the locale when not given).                        |
| `controls`           | `boolean`                               | `true`     | Previous and next buttons.                                                              |
| `indicators`         | `'none' \| 'lines' \| 'dot' \| 'thumb'` | `'lines'`  | Buttons that jump to a slide. `thumb` shows each slide's `thumbnail`, or its `src`.     |
| `indicatorsVertical` | `boolean`                               | `false`    | Stacks the indicators down the side.                                                    |
| `fade`               | `boolean`                               | `false`    | Crossfades instead of sliding.                                                          |
| `captionBackground`  | `boolean`                               | `false`    | A scrim behind each caption.                                                            |
| `dark`               | `boolean`                               | `false`    | Dark controls, indicators and captions, for light slides.                               |
| `wrap`               | `boolean`                               | `true`     | Next on the last slide goes to the first. With `false`, the end controls do nothing.    |
| `autoplay`           | `boolean`                               | `false`    | Rotates the slides, with a button to stop and start the rotation.                       |
| `interval`           | `number`                                | `5000`     | Milliseconds between slides while rotating, at least 1000.                              |

`TCarouselSlide` has `src`, `alt` (an empty string marks the image decorative, the default), `title`, `caption` and
`thumbnail`, all optional strings.

## Slots

| Slot      | Props                      | Replaces                      |
| --------- | -------------------------- | ----------------------------- |
| `slide`   | `{ slide, index, active }` | A slide's image.              |
| `caption` | `{ slide, index }`         | A slide's caption block text. |

## Exposed

`next()`, `previous()` and `show(index)` change the slide from code, through a template ref.

## The shown slide

- A press, an arrow key, rotation or an exposed method slides to the new slide and writes it to `v-model`. A change
  your app makes to `v-model` switches at once, without the slide.
- A value that is not a whole number rounds to the nearest one, an out-of-range value (an infinity included) shows the
  nearest slide, and `NaN` shows the first. None of these is written back.
- A request made while a slide moves is ignored. A `v-model` or `slides` change made while a slide moves is shown when
  the move ends.

## Behaviour and accessibility

- The carousel is a `section` named by `label`, with each slide a group named "1 of 3" and so on.
- ArrowLeft and ArrowRight anywhere inside the carousel move between slides (swapped in a right-to-left layout). They
  are left alone from any `input`, `select`, `textarea` or editable element, with Alt, Control, Meta or Shift held, and
  when an inner handler has already handled the key. A widget in a slot that uses the arrow keys should call
  `preventDefault()` on them, as ARIA widgets do.
- Without `wrap`, the end control is marked `aria-disabled` and its icon dims; it stays focusable, so focus never jumps
  away when it reaches the end, and pressing it does nothing, so it does not stop rotation.
- A change slides with Bootstrap's own classes and transition. With reduced motion it changes at once.
- Autoplay never runs under reduced motion. While it runs, the rotation button comes first and the slides are not
  announced. It pauses while the pointer is over the carousel or focus is inside it, and stops for good when you press
  a control, an indicator or an arrow key, until you press the rotation button again. Starting it with the rotation
  button while the pointer or focus is inside overrides the pause until both have left. Without `wrap`, rotation stops
  on the last slide, so a start there stops again after one interval.
- Touch swipe is not supported yet.

Locale keys: `carousel`, `slideLabel`, `showSlide`, `pauseSlides`, `playSlides`, `previous` and `next`.
