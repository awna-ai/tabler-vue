---
'tabler-vue': minor
---

Add the `v-autosize` directive, which makes a textarea grow with its content through Tabler's own autosize widget, and the `useConfetti` composable, which pours Tabler's confetti over the page from a call and draws nothing when the user prefers reduced motion. Both load Tabler's widget code only in the browser and add nothing to a server render. A directive cannot emit, so `v-autosize` reports a failure to start as a `load-error` DOM event on its textarea; `useConfetti` returns it in an `error` ref.
