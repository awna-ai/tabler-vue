---
'tabler-vue': minor
---

Add the `v-input-mask` directive, which formats what is typed into an input as a pattern (a phone number, a date)
through Tabler's own input-mask widget and IMask. IMask is a new optional peer (`imask`), needed only by apps that use
the directive. The input's `v-model` (not `v-model.lazy`) holds the value it shows, and a value the app sets is formatted on
the next render. The directive's value is its only source of options, it loads Tabler's widget code only in the browser and
adds nothing to a server render, and it reports a failure to start as a `load-error` DOM event on its input.
