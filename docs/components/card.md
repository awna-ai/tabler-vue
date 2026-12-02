---
title: Card
since: '@tabler/core 1.6.0'
---

# Card

Import `TCard`, `TCardHeader`, `TCardBody`, `TCardFooter`, `TCardTitle` and `TCardActions` from `tabler-vue`. Types `CardStatusPosition`, `CardLinkEffect`, `CardStampSize` and `HeadingLevel` are also exported.

A card composes its parts without adding an automatic body or title. A basic card needs only a body:

```vue
<TCard>
  <TCardBody>Used storage</TCardBody>
</TCard>
```

Add a header with a title, subtitle and actions, and a footer:

```vue
<TCard>
  <TCardHeader>
    <TCardTitle subtitle="Last 30 days">Storage</TCardTitle>
    <TCardActions><a href="/reports">Monthly report</a></TCardActions>
  </TCardHeader>
  <TCardBody>Used storage</TCardBody>
  <TCardFooter>Updated today</TCardFooter>
</TCard>
```

Status bars render before the default content. Stamps are decorative icons supplied through a slot; no image assets are included.

```vue
<TCard status="danger" status-position="start" stamp-color="yellow" stamp-size="lg">
  <template #stamp>
    <svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
      <path d="M4 4h16v16H4z" />
    </svg>
  </template>
  <TCardBody>Storage needs attention</TCardBody>
</TCard>
```

Use an anchor for a link card. `href` and other native attributes fall through to the root.

```vue
<TCard as="a" href="/reports" link-effect="pop">
  <TCardBody>Monthly report</TCardBody>
</TCard>

<TCard active aria-current="true">
  <TCardBody>Archive</TCardBody>
</TCard>
```

## Props

| Component    | Prop             | Type                 | Default | Meaning                                                            |
| ------------ | ---------------- | -------------------- | ------- | ------------------------------------------------------------------ |
| `TCard`      | `as`             | `'div' \| 'a'`       | `'div'` | Selects the root element. Anchors receive link styling.            |
| `TCard`      | `active`         | `boolean`            | `false` | Adds the visual active state.                                      |
| `TCard`      | `linkEffect`     | `CardLinkEffect`     | —       | `'pop'` or `'rotate'` hover effect, only for an anchor.            |
| `TCard`      | `status`         | `TablerColor`        | —       | Adds a decorative status bar in this colour.                       |
| `TCard`      | `statusPosition` | `CardStatusPosition` | `'top'` | Status edge: `'top'`, `'start'` or `'bottom'`.                     |
| `TCard`      | `stampColor`     | `TablerColor`        | —       | Colours the stamp icon's background.                               |
| `TCard`      | `stampSize`      | `CardStampSize`      | `'md'`  | Stamp size: `'md'` or `'lg'`.                                      |
| `TCardTitle` | `level`          | `HeadingLevel`       | `3`     | Heading level `2`, `3`, `4`, `5` or `6`.                           |
| `TCardTitle` | `subtitle`       | `string`             | —       | Inline secondary text after the title. Blank text creates no span. |

`TCardHeader`, `TCardBody`, `TCardFooter` and `TCardActions` have no props. They render `div.card-header`, `div.card-body`, `div.card-footer` and `div.card-actions` respectively. `TCardTitle` renders a heading with `card-title` and an optional `span.card-subtitle`.

Any `as` other than `'a'` renders a `div`. Invalid runtime colours add no colour class; an invalid `status` creates no bar. Invalid status positions, stamp sizes and heading levels fall back to their defaults. Invalid link effects add no effect class.

## Slots and attributes

| Component                                                 | Slot       | Meaning                                                                                           |
| --------------------------------------------------------- | ---------- | ------------------------------------------------------------------------------------------------- |
| `TCard`                                                   | `default`  | Composes the parts and other content after the status bar and stamp.                              |
| `TCard`                                                   | `stamp`    | Creates the decorative stamp container and its icon wrapper. Without this slot, no stamp renders. |
| `TCardTitle`                                              | `default`  | Heading content.                                                                                  |
| `TCardTitle`                                              | `subtitle` | Replaces the subtitle text; the slot alone also creates the subtitle span.                        |
| `TCardHeader`, `TCardBody`, `TCardFooter`, `TCardActions` | `default`  | Content of the corresponding part.                                                                |

All parts pass native attributes to their root and emit no component events. Keep the header, body and footer as direct children of the card, and actions inside its header. Supply pictures and other media through slots. Header tabs are not provided; card tables use the existing `TTable` `card` prop.

## Accessibility

A link card's content must not contain other interactive elements, such as links, buttons or inputs. `active` is visual only: add `aria-current` or `aria-pressed` yourself where the card is a selection, on an element that supports that attribute.

The status colour carries no meaning to a screen reader, so say the status in text too. Status bars and stamps are `aria-hidden="true"`; keep stamp content non-interactive and put meaningful information in the card's text. Choose a title heading level that fits the surrounding document. A subtitle is ordinary inline text within the heading.
