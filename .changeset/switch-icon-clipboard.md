---
'tabler-vue': minor
---

Add the first Tabler widget components: a switch icon, the button that swaps between two icons with a boolean `v-model` and Tabler's cancel-or-wait `toggle` event, and a clipboard button that copies a text and shows a copied word. Both run Tabler's own widget code, compiled into the package under `dist/vendor/tabler-core/` with Tabler's and Bootstrap's MIT notices in `THIRD-PARTY-NOTICES.md`, and emit `load-error` when the widget fails to start. The locale gains `copy` and `copied`.
