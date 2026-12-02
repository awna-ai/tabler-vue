---
title: Tag
since: '@tabler/core 1.6.0'
---

# Tag

Import `TTag` and `TTagList` from `tabler-vue`. The parent removes a tag after its `remove` event; a tag never removes itself.

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { TTag, TTagList } from 'tabler-vue'

const labels = ref(['Storage', 'Design'])
function remove(label: string) {
  labels.value = labels.value.filter((value) => value !== label)
}
</script>

<template>
  <TTagList>
    <TTag v-for="label in labels" :key="label" :label="label" removable @remove="remove(label)" />
  </TTagList>
</template>
```

## Props

| Component | Prop          | Type      | Default | Meaning                                                |
| --------- | ------------- | --------- | ------- | ------------------------------------------------------ |
| `TTag`    | `label`       | `string`  | —       | Fallback text and the remove button's naming context.  |
| `TTag`    | `removable`   | `boolean` | `false` | Shows a native close button.                           |
| `TTag`    | `removeLabel` | `string`  | —       | Trimmed explicit accessible name for the close button. |

`TTagList` has no props. It renders `div.tag-list`, Tabler's wrapping flex layout.

## Slots, events and attributes

`TTag`'s default slot replaces the label text and appears before the remove button. Tag addon classes (`tag-avatar`, `tag-icon`, and others) can be put on slot content by hand. `TTagList`'s default slot holds tags. Native attributes pass through to the roots.

`TTag` emits `remove` with no payload when the remove button is activated. `TTagList` emits no component events.

## Accessibility

Pass `label` or `removeLabel` so every remove button has a distinct name when there are several tags. A non-blank `removeLabel` wins; otherwise a trimmed `label` fills the `removeTag` locale string (`'Remove {label}'`), or the `remove` locale string (`'Remove'`) is used without a label. The native `type="button"` close button supports keyboard activation and does not submit a surrounding form.

Removing a tag destroys its focused remove button, so the parent should move focus to the next tag's remove button, or to the list's input or heading, when it handles `remove` (WCAG 2.4.3).
