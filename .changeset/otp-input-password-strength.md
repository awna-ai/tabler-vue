---
'tabler-vue': minor
---

Add two form widgets that run Tabler's own widget code: an OTP input, one text field drawn as one cell per character with a string `v-model`, paste and Backspace across the cells, groups, masking and a `complete` event; and a password strength field, a password input with Tabler's segmented meter, which emits the level and never logs, stores or sends the password. Both read the form field context and take `invalid` and `valid`. The locale gains `passwordStrength`, `strengthWeak`, `strengthFair`, `strengthGood` and `strengthStrong`.
