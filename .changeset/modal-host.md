---
'tabler-vue': minor
---

Add TModalHost and useModal: open a component in a Tabler modal from code, with a handle that closes it and a promise of its result. Modals opened this way stack above any open modal, and every pending result resolves when the host unmounts.
