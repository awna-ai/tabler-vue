---
title: Confetti
since: '@tabler/core 1.6.0'
---

# Confetti

Import `useConfetti` from `tabler-vue`. It is a composable that pours a short shower of confetti over the page when
you call it, through Tabler's own confetti widget. It is one of the [Tabler widgets](../guide/widgets.md).

```vue
<script setup lang="ts">
import { TButton, useConfetti } from 'tabler-vue'

const { burst } = useConfetti({ count: 150 })
</script>

<template>
  <TButton color="primary" @click="burst">Celebrate</TButton>
</template>
```

## Options

`useConfetti(options)` takes an object, a ref or a getter; it is read at each burst. Any option left out keeps
Tabler's default. A number outside its range is moved to the nearest end of it, and a value that is not a number is
left out: Tabler checks only that each is a number, and an infinite count would hang the page, while a speed of 0
would keep the canvas and its animation on the page for good.

| Option     | Type       | Default          | Meaning                                                                             |
| ---------- | ---------- | ---------------- | ----------------------------------------------------------------------------------- |
| `count`    | `number`   | `220`            | How many pieces one burst pours out, 1 to 1000.                                     |
| `duration` | `number`   | `3500`           | How long pieces keep pouring, in milliseconds, 100 to 10000.                        |
| `decay`    | `number`   | `3.5`            | How fast the pour thins out, 0.1 to 20; higher is a sharper first splash.           |
| `fade`     | `number`   | `0.15`           | The share of the viewport's height, at the bottom, where pieces fade out, 0 to 0.9. |
| `speed`    | `number`   | `1`              | A multiplier for the fall speed, 0.1 to 20.                                         |
| `colors`   | `string[]` | Tabler's palette | The pieces' colours. By default, read from the theme at each burst.                 |

## What it returns

| Name    | Type                     | Meaning                                                                                  |
| ------- | ------------------------ | ---------------------------------------------------------------------------------------- |
| `burst` | `() => Promise<void>`    | Pours a burst. A burst while one pours restarts the pour. Resolves once it has started.  |
| `stop`  | `() => void`             | Stops pouring; pieces already falling still land.                                        |
| `error` | `Readonly<Ref<unknown>>` | Why the widget failed to load or start, or `undefined` ([widgets](../guide/widgets.md)). |

## Behaviour and accessibility

- The widget loads on the first burst, in the browser only; calling `burst` during a server render does nothing.
- Nothing is drawn when the user prefers reduced motion (`prefers-reduced-motion: reduce`), or in a viewport with no
  height (a hidden frame), where no piece could land.
- Each burst adds its pieces to those still falling, so many bursts in a row (a held key, rapid clicks) can slow the
  page until they land.
- The confetti is drawn on one canvas fixed over the page, hidden from screen readers (`aria-hidden`) and never in
  the way of a click (`pointer-events: none`). The canvas is added on a burst and removed once the last piece has
  landed, so an idle page carries no extra element.
- When the component that called `useConfetti` unmounts (or the effect scope it ran in stops), the widget is
  disposed and later bursts do nothing; pieces already falling still land, then the canvas is removed. Called with
  no active effect scope (outside `setup`, or after an `await` in a hand-written async `setup()`), it is never disposed.
- Page markup can burst confetti too, with options `useConfetti` never sees: once the widget has loaded, Tabler
  pours confetti on a click on any `data-bs-toggle="confetti"` element that is not disabled, for the life of the page, and reads its
  options from that element's `data-bs-*` attributes unchecked. A `data-bs-count="Infinity"` there hangs the tab on
  a click, and a `data-bs-speed="0"` keeps the animation running for good. Strip `data-bs-*` and `data-tblr-*`
  attributes from untrusted HTML ([widgets](../guide/widgets.md)).
- Confetti is decoration: say what happened in words too (a toast, a heading), since some users will not see it.
- `burst` never rejects: a failure goes to `error`. After a widget throws while it starts, it is tried again only
  when the options change; a chunk that failed to
  load is not loaded again.
