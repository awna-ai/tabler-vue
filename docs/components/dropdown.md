---
since: '@tabler/core 1.6.0'
---

# Dropdown

`TDropdown` presents a list of actions. `TRowActions` supplies a compact icon trigger for a record's actions. `TDropdownPanel` holds form content such as a filter editor. They use Vue state and Reka behaviour with Tabler's peer CSS.

## TDropdown

```vue
<script setup lang="ts">
import { TDropdown, TDropdownItem, TDropdownHeader, TDropdownDivider } from 'tabler-vue'
</script>

<template>
  <TDropdown label="Actions" align="end">
    <TDropdownHeader>Document</TDropdownHeader>
    <TDropdownItem @select="($event) => console.log($event)">Duplicate</TDropdownItem>
    <TDropdownItem disabled hint="Requires access">Publish</TDropdownItem>
    <TDropdownDivider />
    <TDropdownItem tone="danger">Archive</TDropdownItem>
  </TDropdown>
</template>
```

| Prop    | Type                | Default    | Meaning                                                                                                                      |
| ------- | ------------------- | ---------- | ---------------------------------------------------------------------------------------------------------------------------- |
| `label` | `string`            | —          | Text of the default button trigger.                                                                                          |
| `side`  | `'bottom' \| 'top'` | `'bottom'` | Which side of the trigger the menu opens on; it flips when there is no room. Unknown runtime values fall back to `'bottom'`. |
| `align` | `'start' \| 'end'`  | `'start'`  | Menu alignment relative to the trigger. Unknown runtime values fall back to `'start'`.                                       |

| Model  | Type      | Default |
| ------ | --------- | ------- |
| `open` | `boolean` | `false` |

The only emitted event is the model's `update:open`.

| Slot      | Slot props              | Meaning                                                                                                                       |
| --------- | ----------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| `trigger` | `{ open: boolean }`     | Replaces the default trigger. Render exactly one focusable element; Reka attaches button semantics, state and handlers to it. |
| `default` | `{ close: () => void }` | Menu items, headers and dividers. `close()` closes the menu.                                                                  |

The default trigger is a `type="button"` button with `btn dropdown-toggle`. Open triggers also receive `show`. Reka's root renders no element, so `TDropdown` disables automatic attribute inheritance and binds attrs, including a consumer's `class`, to the default trigger. With a custom trigger slot, put attrs on that slot's element instead.

### TDropdownItem

| Prop       | Type          | Default | Meaning                                                                                                    |
| ---------- | ------------- | ------- | ---------------------------------------------------------------------------------------------------------- |
| `disabled` | `boolean`     | `false` | Keeps the item listed, skips it during arrow navigation and prevents selection.                            |
| `tone`     | `TablerColor` | —       | Text colour from the literal Tabler colour map. Unsupported runtime values emit no colour class.           |
| `hint`     | `string`      | —       | Visible description, including for disabled items. A server-stable ID connects it with `aria-describedby`. |
| `active`   | `boolean`     | `false` | Adds Tabler's `active` class.                                                                              |

| Event    | Payload | Meaning                                                                                            |
| -------- | ------- | -------------------------------------------------------------------------------------------------- |
| `select` | `Event` | Fires for an enabled selection. Call `event.preventDefault()` synchronously to keep the menu open. |

| Slot      | Slot props | Meaning                                                               |
| --------- | ---------- | --------------------------------------------------------------------- |
| `default` | None       | The label.                                                            |
| `icon`    | None       | Content before the label. Give the icon `class="dropdown-item-icon"`. |

There is no model. Items render `.dropdown-item` with `role="menuitem"`. Disabled items carry `.disabled` and `aria-disabled="true"`. A hint is the item's accessible description and is not a separate menu item.

### TDropdownHeader and TDropdownDivider

`TDropdownHeader` renders `.dropdown-header` and takes a default slot without slot props. `TDropdownDivider` renders `.dropdown-divider` with `role="separator"` and has no slots. Neither component has props, a model or emitted events.

## TRowActions

```vue
<script setup lang="ts">
import { TRowActions, type RowActionItem } from 'tabler-vue'

const actions: readonly RowActionItem[] = [
  { key: 'copy', label: 'Duplicate' },
  { key: 'publish', label: 'Publish', disabled: true, hint: 'Requires access' },
  { key: 'archive', label: 'Archive', tone: 'danger' },
]
</script>

<template>
  <TRowActions label="Document actions" :items="actions" @select="(key) => console.log(key)" />
</template>
```

| Prop    | Type                       | Default  | Meaning                                    |
| ------- | -------------------------- | -------- | ------------------------------------------ |
| `label` | `string`                   | Required | Accessible name of the icon button.        |
| `items` | `readonly RowActionItem[]` | Required | Listed actions. Each `key` must be unique. |
| `align` | `'start' \| 'end'`         | `'end'`  | Menu alignment.                            |

`RowActionItem` has required `key: string` and `label: string`, and optional `disabled: boolean`, `hint: string` and `tone: TablerColor`.

| Event    | Payload       | Meaning                             |
| -------- | ------------- | ----------------------------------- |
| `select` | `key: string` | Identifies the enabled item chosen. |

| Slot   | Slot props | Meaning                                                                                              |
| ------ | ---------- | ---------------------------------------------------------------------------------------------------- |
| `icon` | None       | Replaces the default vertical three-dot SVG. Keep decorative icons hidden from assistive technology. |

There is no model; open state is internal. The trigger is `.btn.btn-action`, named by `label`, and the default SVG has `aria-hidden="true"`. Consumer attrs bind to the trigger. Disabled hints and keyboard behaviour match `TDropdown`.

## TDropdownPanel

Use a panel for fields rather than placing inputs in action menu items.

```vue
<script setup lang="ts">
import { TDropdownPanel } from 'tabler-vue'
</script>

<template>
  <TDropdownPanel label="Filters">
    <template #default="{ close }">
      <label>Title <input class="form-control" /></label>
      <button type="button" class="btn" @click="close">Apply</button>
    </template>
  </TDropdownPanel>
</template>
```

| Prop    | Type               | Default   | Meaning                                                          |
| ------- | ------------------ | --------- | ---------------------------------------------------------------- |
| `label` | `string`           | —         | Text of the default button trigger; the trigger names the panel. |
| `align` | `'start' \| 'end'` | `'start'` | Panel alignment. Unknown runtime values fall back to `'start'`.  |

| Model  | Type      | Default |
| ------ | --------- | ------- |
| `open` | `boolean` | `false` |

The model emits `update:open`. The `close-auto-focus` event receives an `Event`: calling `preventDefault()` keeps focus off the trigger so you can place it yourself; it is not emitted when Tab already moved focus past the trigger.

| Slot      | Slot props              | Meaning                                                          |
| --------- | ----------------------- | ---------------------------------------------------------------- |
| `trigger` | `{ open: boolean }`     | Replaces the default trigger with exactly one focusable element. |
| `default` | `{ close: () => void }` | Form content; `close()` closes the panel.                        |

The panel is a non-modal `role="dialog"`, named by the trigger through `aria-labelledby`. It uses `.dropdown-menu.dropdown-menu-card.show.p-3`. Opening moves focus to its first tabbable element. Give a panel at least one focusable element: with none, focus stays on the trigger. Default trigger styling and attrs follow `TDropdown`.

## Layers, positioning and keyboard

Inside a `TModal`, `TOffcanvas` or `TDropdownPanel`, the menu renders inside that nearest layer. Elsewhere it renders into the body, escaping a `.table-responsive` or scrolling card's clipping. A panel provides its body as the layer for nested menus: choosing a nested action keeps the panel open. Menus and panels scroll when taller than the available viewport height. They use a 4 px trigger offset and an 8 px viewport gutter, with Reka collision handling. Alignment uses Reka's `align`; no `data-bs-popper` or Bootstrap positioning classes are emitted. `TDropdown` also accepts `side="top"` to open above the trigger, with collision handling that flips it below when needed.

- Enter or Space on a menu trigger opens it. Arrow keys move between enabled items; Home and End move to the first and last enabled item. Enter or Space selects an enabled item.
- Escape closes the menu or panel and returns focus to its trigger. In a modal, Escape on an open menu closes only that menu.
- Tab closes a menu and focuses the next tabbable element after its trigger, inside the trigger's nearest dialog when present. When the trigger is the last tab stop in its dialog or on the page, Tab returns focus to the trigger. Shift-Tab closes the menu and focuses its trigger.
- Within a panel, Tab moves between fields and never wraps: Tab past the last field (or Shift-Tab before the first) closes it and moves on as the menu does.
- A pointerdown outside closes the menu or panel. Focus stays where the outside interaction puts it.

An `id` on the default trigger or on the focusable element in the trigger slot is supported; the menu or panel uses that actual id for its accessible name. Keep hints short: the item's accessible name is its label, and the hint is its description.

## Server rendering

The server renders only the trigger for `TDropdown`, `TRowActions` and `TDropdownPanel`, whether initially open or closed. Menu and panel portals mount on the client only.

The components link the trigger, menu and hint through generated ids from Reka and Vue’s `useId`. If two Vue apps share a page, set different `app.config.idPrefix` values for each app, as [Vue’s documentation advises](https://vuejs.org/api/application.html#app-config-idprefix). Otherwise, those links can point into the other app.
