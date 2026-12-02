---
'tabler-vue': minor
---

Add `TDatepicker`, a date field with Tabler's calendar popup. Its `v-model` is the picked date as `YYYY-MM-DD` (or an array in `multiple` and `range` modes), and it takes a display format, minimum and maximum dates, a locale, the first weekday, the popup's placement, the control sizes and the form field's state. Inside a modal, offcanvas or popover the calendar opens in that overlay and Escape closes only the calendar. It needs the optional peer `vanilla-calendar-pro`. A calendar that fails to load makes the component emit `load-error`. The calendar it installs drops its HTML options (`layouts` and `popups`), and the field drops `data-bs-*` and `data-tblr-*` attributes.
