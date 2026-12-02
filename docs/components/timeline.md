---
title: Timeline
since: '@tabler/core 1.6.0'
---

# Timeline

Import `TTimeline`, `TTimelineItem` and `TimelineHeadingLevel` from `tabler-vue`.

```vue
<TTimeline label="Activity">
  <TTimelineItem title="Deploy started" time="2 hrs ago" datetime="2026-01-01T10:00" description="Preparing files." color="blue">
    <template #icon>+</template>
  </TTimelineItem>
  <TTimelineItem title="Deploy finished" />
</TTimeline>
```

## Props

| Component       | Prop          | Type                   | Default | Meaning                                   |
| --------------- | ------------- | ---------------------- | ------- | ----------------------------------------- |
| `TTimeline`     | `simple`      | `boolean`              | `false` | Hides icons and removes the card indent.  |
| `TTimeline`     | `label`       | `string`               | —       | Names the unordered list.                 |
| `TTimelineItem` | `title`       | `string`               | —       | Event heading.                            |
| `TTimelineItem` | `time`        | `string`               | —       | Pre-formatted time text.                  |
| `TTimelineItem` | `datetime`    | `string`               | —       | Machine-readable value for `time`.        |
| `TTimelineItem` | `description` | `string`               | —       | Secondary-coloured description paragraph. |
| `TTimelineItem` | `color`       | `TablerColor`          | —       | Light background colour of the icon box.  |
| `TTimelineItem` | `level`       | `TimelineHeadingLevel` | `3`     | Heading level `2`, `3`, `4`, `5` or `6`.  |

Invalid runtime levels fall back to `3`; invalid colours add no class. Time strings are displayed as supplied, without client-only date formatting.

## Slots

`TTimeline` has a default slot. Keep its `TTimelineItem` children direct so the connecting lines apply.

| Item slot | Meaning                                                                      |
| --------- | ---------------------------------------------------------------------------- |
| `icon`    | Creates the decorative icon box. With no slot, no icon box renders.          |
| `title`   | Replaces the title text and creates a heading even without the prop.         |
| `time`    | Replaces the time text and creates the time container even without the prop. |
| `default` | Adds content after the description inside the card body.                     |

An item without an icon keeps the card's indent and the connector line. Use `simple` for an icon-less timeline.

Neither component emits component events.

## Accessibility

A blank `label` on `TTimeline` emits no `aria-label`.

The timeline is an unordered list of events. Choose heading levels to fit the surrounding document; headings retain Tabler's `h4` visual style. The icon box is `aria-hidden="true"`; put meaningful event information in the title, description or body and keep icon content non-interactive. When `datetime` is supplied, visible time content is wrapped in a semantic `time` element; otherwise it is ordinary text. A datetime alone does not create an empty time container.
