---
'tabler-vue': minor
---

Add `TSortable`, a list whose items can be dragged into a new order through Tabler's own sortable widget and SortableJS, which becomes an optional peer. It emits the new order through `v-model` for Vue to render, moves the focused item with Alt and an arrow key, and announces where it went. It loads its widget code only in the browser, sets `window.Sortable` to SortableJS unless the page set its own, and adds nothing to a server render. The locale gains `sortableMoved`.
