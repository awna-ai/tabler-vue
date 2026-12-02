---
title: Tabler widgets
---

# Tabler widgets

Some components wrap one of Tabler's own JavaScript widgets: [`TSwitchIcon`](../components/switch-icon.md),
[`TClipboard`](../components/clipboard.md), [`TDatepicker`](../components/datepicker.md),
[`TSparkline`](../components/sparkline.md), [`TCountUp`](../components/count-up.md),
[`TOtpInput`](../components/otp-input.md), [`TPasswordStrength`](../components/password-strength.md) and
[`TSortable`](../components/sortable.md) so far, with the
[`v-autosize`](../components/autosize.md) and [`v-input-mask`](../components/input-mask.md) directives and the
[`useConfetti`](../components/confetti.md) composable.
They share these rules, with the differences each rule names.

## How a widget loads

- The component renders its markup on the server and on the client like any other. Tabler's widget code loads only
  in the browser, after the component mounts (for a directive, after its element mounts; for `useConfetti`, on the
  first burst), as a chunk of its own; until it has loaded, the markup is there but the behaviour is not.
- The chunk is that one widget's source from `@tabler/core/js/src`, compiled into tabler-vue at its build, never
  Tabler's whole JavaScript bundle (which would arm Bootstrap's page-wide handlers and break the library's own
  dropdowns). So the widget code is the version tabler-vue was built with; your `@tabler/core` supplies only the CSS.
  A Tabler fix to a widget reaches you with a tabler-vue release.
- Unmounting the component disposes the widget and leaves nothing behind. `useConfetti`'s pieces already falling
  still land first; then its canvas is removed.

## When a widget fails to start

If the chunk fails to load, or the widget throws while it starts, the component emits `load-error` with the reason
and writes nothing to the console. The markup stays, without its behaviour: a switch icon that does not switch, a
copy button that does not copy. Behaviour the widget adds (such as the switch icon keeping a press from reaching a
clickable row) is missing too, both then and before the chunk has loaded. Listen for it to show your own message or to
report it:

```vue
<TClipboard text="npm install tabler-vue" @load-error="(reason) => report(reason)" />
```

A directive cannot emit, so `v-autosize` and `v-input-mask` dispatch `load-error` as a DOM event on their element, with the reason in
`event.detail`; it does not bubble. `useConfetti` returns the reason in its `error` ref instead.

```vue
<textarea v-autosize @load-error="(event) => report(event.detail)"></textarea>
```

A chunk that fails to load is not loaded again while the component stays mounted; remount it (for example with a new
`key`) to try again. A widget that loaded but threw while it started is tried again when its options or its element
change.

## Markup on your page that a widget picks up

When a widget's chunk loads, Tabler's code also starts that widget on any element already on the page that carries
its toggle attribute, as Tabler's own pages do. The library's own markup never carries these attributes, but markup
of yours that does gets a second, separate copy of the widget from tabler-vue's chunk. That includes HTML you render
from users: a sanitizer such as DOMPurify keeps `data-*` attributes by default, so user content holding
`<button data-bs-toggle="clipboard" data-bs-text="…">` would become a working copy button that puts the author's text on
the clipboard of whoever presses it. Datepicker markup is armed on any later click or focus too, and can write a date
into any element its selectors name (tabler-vue's calendar drops its HTML options, `layouts` and `popups`). Strip
attributes whose names start with `data-bs` or `data-tblr` from untrusted HTML (Bootstrap reads `data-bsgroup` as
the option `group`, with no hyphen), and `data-countup`, `data-mask`, `data-mask-visible` and `data-sortable`,
which have no prefix.

| Component           | Elements the widget starts on load                                          |
| ------------------- | --------------------------------------------------------------------------- |
| `TSwitchIcon`       | `[data-bs-toggle="switch-icon"]`, `[data-tblr-toggle="switch-icon"]`        |
| `TClipboard`        | `[data-bs-toggle="clipboard"]`, `[data-tblr-toggle="clipboard"]`            |
| `TDatepicker`       | `[data-bs-toggle="datepicker"]`, `[data-tblr-toggle="datepicker"]`          |
| `TSparkline`        | `[data-bs-toggle="sparkline"]`, `[data-tblr-toggle="sparkline"]`            |
| `TCountUp`          | `[data-countup]`, `[data-tblr-countup]`                                     |
| `TOtpInput`         | `[data-bs-toggle="otp"]`, `[data-tblr-toggle="otp"]`                        |
| `TPasswordStrength` | `[data-bs-strength]`, `[data-tblr-strength]`                                |
| `TSortable`         | `[data-sortable]`                                                           |
| `v-autosize`        | `[data-bs-toggle="autosize"]`, `[data-tblr-toggle="autosize"]`              |
| `v-input-mask`      | `[data-mask]`                                                               |
| `useConfetti`       | a click on `[data-bs-toggle="confetti"]` or `[data-tblr-toggle="confetti"]` |

The confetti widget does not start on load: once its chunk has loaded, it bursts on every click on such an element that is not disabled,
added before or after, for the life of the page, even after every `useConfetti` has gone. It reads that element's
`data-bs-*` options unchecked, so `data-bs-count="Infinity"` hangs the tab on a click (see
[Confetti](../components/confetti.md)). Autosize and input-mask instances started on page markup are never disposed
by the library. `v-input-mask` removes `data-mask` and `data-mask-visible` from its own input. An input mask started
on page markup reads its pattern from `data-mask` and IMask's options from the
element's attributes whose names start with `data-bs` or `data-tblr` (no hyphen needed, `data-bs-config` JSON included); it only formats what is typed into that element.

A page that also loads Tabler's own JavaScript (a script tag, or its own import of `@tabler/core`) arms Bootstrap's
page-wide handlers, and those break `TDropdown`'s Escape key. Use the components instead.

## Licences

The widget chunks carry Tabler's MIT-licensed widget code and the Bootstrap helpers it includes, also MIT. The package
ships both notices in `THIRD-PARTY-NOTICES.md`.

## Options that recreate a widget

A component restarts its widget when an option it passes to Tabler changes. It compares options by their structure
(plain objects and arrays key by key, cycles included), so an equal new object keeps the widget. A function or a
`Date` compares by identity: one made fresh on each render restarts the widget each time, so keep such values stable.
After a widget throws while it starts, it is tried again only when its options or its element change; a chunk that
failed to load waits for a remount (above).
