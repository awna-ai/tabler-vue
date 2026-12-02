# Offcanvas

since: @tabler/core 1.6.0

`TOffcanvas` renders a named sliding panel with Tabler styling and Vue-native behavior. Import Tabler's stylesheet in your application.

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { TOffcanvas } from 'tabler-vue'

const open = ref(false)
</script>

<template>
  <button @click="open = !open">Toggle settings</button>
  <TOffcanvas v-model:open="open" title="Settings" :width="320">
    <p>Choose your display preferences.</p>
    <template #footer="{ close }">
      <button type="button" class="btn" @click="close">Done</button>
    </template>
  </TOffcanvas>
</template>
```

| Prop          | Type                                                          | Default  | Meaning                                                                                                                                                                          |
| ------------- | ------------------------------------------------------------- | -------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `title`       | `string`                                                      | Required | The accessible name, unless replaced by the header slot.                                                                                                                         |
| `placement`   | `OffcanvasPlacement`: `'start' \| 'end' \| 'top' \| 'bottom'` | `'end'`  | The edge the panel slides from.                                                                                                                                                  |
| `width`       | `number`                                                      | Unset    | A finite positive pixel width, written to `--tblr-offcanvas-width`. Only `start` and `end` use it; Tabler sizes `top` and `bottom` by height. Invalid values add no width style. |
| `modal`       | `boolean`                                                     | `true`   | Adds a backdrop, traps focus and blocks the page. A change while open applies at the next opening.                                                                               |
| `dismissible` | `boolean`                                                     | `true`   | Allows Escape, outside presses and the header close button.                                                                                                                      |

## Model, events and slots

`v-model:open` is a boolean, defaulting to `false`. Closing emits `update:open` with `false`.

`closed` fires once the close slide finishes and, in modal mode, the following backdrop fade finishes, provided the panel is still closed. Reopening cancels a pending close notification.

The optional `header` slot replaces the title text inside the dialog title, so its content becomes the accessible name. Supply meaningful text. The default slot supplies the body. Both the default and optional `footer` slots receive `{ close: () => void }`. Calling `close()` closes even a non-dismissible panel. The footer wrapper renders only when its slot exists. The close button uses the configured `locale.close` label.

## Modes, focus and dismissal

Use the default modal mode for a task that needs the user's attention before returning to the page. It has a backdrop, locks page scrolling, hides the surrounding page from assistive technology and traps Tab and Shift-Tab. Initial focus follows the modal's rules: the first tabbable child, normally the header close button, or the dialog itself when there is none. Editable hosts participate in modal initial focus and Tab handling. Focus returns as in [Modal](./modal.md#nested-modals), including nested focus return and covered closes.

Use `:modal="false"` for a docked tool panel beside an interactive page. It has no backdrop, focus trap or scroll lock. Reka's default initial focus moves to the first tabbable child, or the dialog when there is none. Docked initial focus uses Reka's candidate rules without the modal's editable-host correction. Tab and Shift-Tab leave the panel at its edges or when the panel itself is focused with nothing focusable inside. In those cases, the library stops the Tab keydown from bubbling past the panel, so document-level Tab listeners do not see it. Moving focus outside never closes it. Closing returns focus to the recorded opener only when that opener is still connected and focus is still inside the panel or on the page body. If an outside input or another element has received focus, it keeps focus.

Escape closes the topmost dismissable layer wherever focus is, including when focus is on the page outside a docked panel. A modal backdrop press closes a dismissible modal panel. A primary pointer press outside a docked panel closes it while letting the page receive the press. Right-clicks and Ctrl-clicks outside never dismiss either mode, and neither does a press on a toast. Reka records the element that has focus when the panel opens as its trigger, and a press on it does not dismiss a docked panel, so a focusable button that toggles `open` closes without reopening the panel. An opener that takes no focus when pressed, or a panel opened while focus is on the body, gets no exemption: wire such an opener as `open = true` or keep it focusable. The exempt element stays recorded until a later opening records another. With `:dismissible="false"`, Escape and outside presses do not close either mode and the header close button is absent. Slot actions can still call `close()`.

## Transitions and nesting

Opening adds `show` after the panel is connected and its initial layout has been read. Closing keeps `show` and adds `hiding`, preserving visibility while the panel slides out. The modal backdrop fades after the slide. Tabler's reduced-motion styles remove the transition; a zero-duration transition completes synchronously.

There is one modal stack per page, shared by every app on the page that uses the same copy of the library. Every panel portals to the body. Nested dropdowns portal into the panel, so selection stays inside its dismissal and focus boundary.

A `TModal` can open above either mode. Above a modal offcanvas it makes the lower panel inert; above a docked panel it blocks pointer interaction below itself. Escape reaches only the top layer, and closing the modal returns focus to its opener in the panel. A modal offcanvas opened inside a `TModal` covers it and uses the shared modal stack. Nested panels use modal/backdrop z-index variables with fallbacks of 1055/1050, adding 10 per stack depth. Depth zero keeps Tabler's defaults.

Unsupported combinations:

- A docked panel inside an open `TModal`, because it renders beneath that modal.
- A docked panel opened while a modal panel or a `TModal` is open.
- A modal panel opened while a docked panel is open, because its backdrop sits under the docked panel.

Changing `modal` while open applies only on the next opening.

## Server rendering

The server renders no panel markup in either mode, whether `open` is true or false. The panel appears on the client.
