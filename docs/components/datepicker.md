---
title: Datepicker
since: '@tabler/core 1.6.0'
---

# Datepicker

Import `TDatepicker` from `tabler-vue`. It is a text field that opens a calendar when it is clicked or focused, through
Tabler's own datepicker widget. It is one of the [Tabler widgets](../guide/widgets.md).

The calendar is [Vanilla Calendar Pro](https://vanilla-calendar.pro), an optional peer: install it next to tabler-vue
when you use the Datepicker (`pnpm add vanilla-calendar-pro`). Tabler's stylesheet styles it; import none of the
calendar's own CSS.

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { TDatepicker, TFormField } from 'tabler-vue'

const start = ref<string | null>('2026-03-14')
const days = ref<string[]>([])
</script>

<template>
  <TFormField label="Start date" hint="The first day of the trip">
    <TDatepicker v-model="start" format="DD.MM.YYYY" min="2026-01-01" />
  </TFormField>
  <TFormField label="Days off">
    <TDatepicker v-model="days" mode="range" />
  </TFormField>
</template>
```

## Props

| Prop           | Type                                   | Default     | Meaning                                                                                                                                 |
| -------------- | -------------------------------------- | ----------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| `v-model`      | `string \| string[] \| null`           | —           | The picked dates as `YYYY-MM-DD`: a string or `null` in `single` mode, an array otherwise. Any other value counts as no date.           |
| `mode`         | `'single' \| 'multiple' \| 'range'`    | `'single'`  | One date, any number of dates, or a range (the first and the last day).                                                                 |
| `format`       | `string \| Intl.DateTimeFormatOptions` | —           | How the field shows a date: a pattern of `YYYY`, `MM`, `M`, `DD` and `D`, `'iso'`, or `Intl` options. Default: the locale's short date. |
| `min`          | `string`                               | —           | The first date that can be picked, as `YYYY-MM-DD`.                                                                                     |
| `max`          | `string`                               | —           | The last date that can be picked, as `YYYY-MM-DD`.                                                                                      |
| `locale`       | `string`                               | `'default'` | A BCP 47 tag for the month and weekday names; `'default'` is the browser's.                                                             |
| `firstWeekday` | `0` to `6`                             | `1`         | The first day of the week: `0` is Sunday, `1` Monday.                                                                                   |
| `placement`    | `'left' \| 'center' \| 'right'`        | `'left'`    | Which edge of the field the calendar lines up with.                                                                                     |
| `size`         | `'sm' \| 'md' \| 'lg'`                 | `'md'`      | The field size.                                                                                                                         |
| `disabled`     | `boolean`                              | `false`     | The field is disabled and the calendar does not open.                                                                                   |
| `invalid`      | `boolean`                              | `false`     | Shows the field as invalid. Inside a [`TFormField`](./form-field.md) the field's own state applies too.                                 |
| `valid`        | `boolean`                              | `false`     | Shows the field as valid.                                                                                                               |

Other attributes (`placeholder`, `aria-label`) go on the `<input>`, except `data-bs-*` and `data-tblr-*`, which are dropped (Tabler would read them as widget options). With a `name`, a form submits the field's text, in the display format, not `YYYY-MM-DD`: use `format="iso"`, or submit the model yourself. Inside a `TFormField` the field takes its
id, description and required flag. A typed or pasted date the format can read becomes the model too; it is not checked against `min` and `max`, and text the format cannot read stays in the field without changing the model.

## Events

| Event               | Payload                      | When                                                                                                   |
| ------------------- | ---------------------------- | ------------------------------------------------------------------------------------------------------ |
| `update:modelValue` | `string \| string[] \| null` | A date was picked, typed or cleared.                                                                   |
| `load-error`        | `unknown`                    | The widget failed to start: for example, the calendar failed to load ([widgets](../guide/widgets.md)). |

## Behaviour and accessibility

- The calendar opens under the field when it is clicked or focused, and closes after a pick in `single` mode, after
  the second day in `range` mode, on Escape, or when focus leaves both.
- Inside a [`TModal`](./modal.md), the calendar opens inside the dialog, so it sits above it and takes clicks and
  focus. Escape closes the calendar only, never the modal. The other overlays that give their content a layer
  (`TOffcanvas`, `TPopover`) take the calendar the same way; a `TDropdownPanel`, whose body scrolls, would clip it.
- A new model from your code updates the field without restarting the widget. A new `mode`, `format`, `min`, `max`,
  `locale`, `firstWeekday` or `placement` restarts it on the same field, keeping the picked dates. Pass the same
  `format` object rather than a new one on each render.
- There is no inline calendar: Tabler's inline mode replaces the element it is given, which a Vue component cannot
  hand over. Use the field.
- Week numbers are left out: Tabler 1.6.0's stylesheet has no rules for them.

## Markup and HTML

The calendar writes some of its options as HTML (`layouts`, `popups[].html` and its range tooltip). The component
passes none of those, has no prop for them, and drops `data-bs-*` and `data-tblr-*` attributes from the field, so neither your props nor
your attributes reach them.

Loading the Datepicker also arms Tabler's own datepicker on any `data-bs-toggle="datepicker"` markup on the page, at
once and on every later click or focus, with options from that markup's `data-bs-*` attributes. When tabler-vue
installs the calendar, it drops `layouts` and `popups` from every calendar, so such markup cannot inject HTML through
them; a page that installs its own `window.VanillaCalendarPro` keeps its own. That markup can still write a date into
any element its selectors name. Strip `data-bs-*` and `data-tblr-*` from untrusted HTML
([widgets](../guide/widgets.md)).
