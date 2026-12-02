# Modal

since: @tabler/core 1.6.0

`TModal` renders a named modal dialog with Tabler styling and Vue-native behavior. Import Tabler's stylesheet in your application.

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { TModal } from 'tabler-vue'

const open = ref(false)
</script>

<template>
  <button @click="open = true">Open settings</button>
  <TModal v-model:open="open" title="Settings">
    <p>Choose your display preferences.</p>
    <template #footer="{ close }">
      <button type="button" class="btn" @click="close">Done</button>
    </template>
  </TModal>
</template>
```

| Prop           | Type                                                  | Default  | Meaning                                                                           |
| -------------- | ----------------------------------------------------- | -------- | --------------------------------------------------------------------------------- |
| `title`        | `string`                                              | Required | The accessible name, unless replaced by the header slot.                          |
| `describedBy`  | `string`                                              | Unset    | The id of an element inside the modal that describes it.                          |
| `size`         | `ModalSize`: `'sm' \| 'md' \| 'lg' \| 'xl' \| 'full'` | `'md'`   | Medium adds no size class.                                                        |
| `status`       | `TablerColor`                                         | Unset    | Adds a status color strip above the header.                                       |
| `blur`         | `boolean`                                             | `true`   | Applies Tabler's modal blur.                                                      |
| `centered`     | `boolean`                                             | `false`  | Centers the dialog vertically.                                                    |
| `scrollable`   | `boolean`                                             | `false`  | Scrolls the body inside the dialog.                                               |
| `dismissible`  | `boolean`                                             | `true`   | Allows Escape, outside presses (except on a toast), and the header close button.  |
| `initialFocus` | `string \| HTMLElement \| null`                       | Unset    | A selector within the dialog, or an element contained by it, to focus on opening. |

## Model and slots

`v-model:open` is a boolean, defaulting to `false`. Closing emits `update:open` with `false`.

The optional `header` slot replaces the title text inside the dialog's title element, so its content becomes the accessible name. Supply meaningful text.

The default slot supplies the body. Both the default and optional `footer` slots receive `{ close: () => void }`. Calling `close()` closes even a non-dismissible modal. The footer wrapper renders only when the footer slot exists.

The close button uses the configured `locale.close` label.

## Focus and dismissal

On opening, `initialFocus` focuses the matching contained element. An invalid or missing selector, a disabled or hidden target, or an element outside the dialog falls back to Reka's default: the first tabbable candidate, normally the header close button. With no tabbable child, focus goes to the dialog itself. Tab and Shift-Tab wrap within the dialog, including content-editable hosts without a negative `tabindex`. An element with `contenteditable="false"` is not an editable tab stop. A content-editable host can receive initial focus when it is the first or only tab stop. The internal candidate list copies Reka 2.11.0's rules for HTML and SVG elements (Reka's walker accepts any element) and adds editable hosts. Tab recovery runs only when focus is on the dialog container; other elements inside the dialog retain normal Tab behavior. Nested dismissable layers own their Tab handling. After the browser's Tab move, if focus has left the still-open dialog, it returns to the first tab stop (the last on Shift-Tab).

See [Nested modals](#nested-modals) for focus return on close and unmount.

By default, Escape, a press on the backdrop surface, a primary-button click on the gap between a centered or scrollable dialog box and its content, and the header close button close the modal. Pressing the wrapper scrollbar does not dismiss the modal. Ctrl-click does not dismiss it. Gap dismissal waits for the click after a touch press, so the follow-up click cannot land on the page beneath a removed modal. With `:dismissible="false"`, those presses and Escape do not close it and the header close button is absent. Slot actions can still call `close()`.

This library's other overlays opened inside a modal portal into the dialog. Choosing a nested dropdown item does not close the modal. A menu another library portals to the body sits behind the modal.

## Nested modals

Every `TModal` portals directly to the body, including one declared inside another modal. This keeps fixed positioning relative to the viewport even when the outer modal blurs its backdrop or scrolls. Other overlays, such as dropdowns, still portal into their containing dialog.

Each nesting depth adds 10 to Tabler's `--tblr-modal-zindex` and `--tblr-backdrop-zindex` through inline `calc()` values. Depth zero keeps Tabler's defaults. This step assumes `--tblr-modal-zindex` minus `--tblr-backdrop-zindex` stays under 10; Tabler's default difference is 5. With the default values, the inner backdrop is at 1060, above the outer modal at 1055, and the inner modal is at 1065. From depth 2, modal layers begin to overtake Tabler's popover (1070), tooltip (1080) and toast (1090) layers: the modal is at 1075 at depth 2, 1085 at depth 3 and 1095 at depth 4. A body-portalled toast can therefore sit under a deep modal.

Only the topmost modal traps Tab and takes Escape or a backdrop press. Lower modal wrappers are `inert` until uncovered. This requires a browser with `inert` support (Chrome 102, Safari 15.5, Firefox 112); otherwise only the backdrop and Reka's focus trap separate the layers. A non-dismissible topmost modal prevents Escape from closing either modal. Opening two sibling modals in the same tick is not supported: Reka's `hideOthers` would hide each other's wrapper.

The modal records the focused opener before pushing its stack entry. If nothing was focused when the modal opened (focus on the page body), it has no opener, and focus goes to the next open modal's dialog. Closing, including unmounting while open, schedules focus return in a timer registered during the unmount event, before Reka's own cleanup timer. If the modal has reopened before that task runs, it leaves focus alone, unless the component is unmounting. If another modal was pushed after this close, or any entry that was above this modal at close is still open, it saves its opener and leaves focus to that modal. Otherwise it tries its connected opener with scrolling prevented, then saved openers newest first, then the next open modal's dialog. Saved openers must be connected and, while a modal remains open, inside that modal's wrapper; targets that do not take focus are skipped. The saved list is taken once per return. While a modal remains open, unused targets are saved again in their original order; a completed return clears any saved targets when the stack is empty. If no target takes focus, removing the closed content leaves focus on the body. Closing a modal removes the modals declared inside it at once, including their backdrops, while its own dialog content stays through its fade.

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { TModal } from 'tabler-vue'

const outerOpen = ref(false)
const innerOpen = ref(false)
</script>

<template>
  <button type="button" class="btn" @click="outerOpen = true">Open outer modal</button>
  <TModal v-model:open="outerOpen" title="Outer modal">
    <button type="button" class="btn" @click="innerOpen = true">Open inner modal</button>
    <TModal v-model:open="innerOpen" title="Inner modal">
      <p>This modal stays relative to the viewport.</p>
      <template #footer="{ close }">
        <button type="button" class="btn" @click="close">Close inner modal</button>
      </template>
    </TModal>
  </TModal>
</template>
```

## Closing and server rendering

`closed` fires once the close fade has finished, so a parent can unmount the modal without cutting the fade. Reopening during the fade emits no `closed` for that close. Unmounting an open modal emits no `closed`; unmounting during the close fade emits it at once.

Closing removes `show` and makes the leaving modal inert. The modal remains mounted through its fade, then the backdrop fades out. With reduced motion, both transitions finish immediately. The focus trap and modal isolation release as closing begins.

The server renders no modal markup, whether `open` starts true or false. The modal portal mounts on the client only.

## Opening a modal from code

`TModalHost` serves an application or subtree. `useModal()` opens a component inside a `TModal` from code and returns a handle whose `result` promise resolves when the modal closes. Wrap the application, or the subtree whose children call `useModal()`, in one host.

```vue
<!-- Application root -->
<script setup lang="ts">
import { TModalHost } from 'tabler-vue'
import DraftList from './DraftList.vue'
</script>

<template>
  <TModalHost><DraftList /></TModalHost>
</template>
```

```vue
<!-- RenameForm.vue -->
<script setup lang="ts">
import { ref } from 'vue'

const props = defineProps<{ name: string }>()
const emit = defineEmits<{ close: [name?: string] }>()
const draft = ref(props.name)
</script>

<template>
  <label class="form-label" for="rename-draft">Name</label>
  <input id="rename-draft" v-model="draft" class="form-control" />
  <button type="button" class="btn btn-primary mt-3" @click="emit('close', draft)">Save</button>
</template>
```

```vue
<!-- DraftList.vue -->
<script setup lang="ts">
import { useModal } from 'tabler-vue'
import RenameForm from './RenameForm.vue'

const modal = useModal()

async function rename() {
  const name = await modal.open<string>(RenameForm, { title: 'Rename draft', props: { name: 'Q3 report' } })
    .result
  if (name !== undefined) await fetch('/api/drafts/1', { method: 'PATCH', body: JSON.stringify({ name }) })
}
</script>

<template>
  <button type="button" class="btn" @click="rename">Rename</button>
</template>
```

`useModal()` returns `open(component, options)` and `closeAll()`. `open()` returns a `ModalHandle`: `close(result?)` closes the modal from code, and `result` is a `Promise` of the result or `undefined`.

| `ModalOptions` key | Type                      | Default             | Meaning                                                                           |
| ------------------ | ------------------------- | ------------------- | --------------------------------------------------------------------------------- |
| `title`            | `string`                  | Required            | The modal's title and accessible name.                                            |
| `props`            | `Record<string, unknown>` | None                | Props for the component and the footer component. A `reactive` object stays live. |
| `footer`           | `Component`               | None                | A component rendered in the modal footer, with the same props and `close`.        |
| `size`             | `ModalSize`               | `'md'`              | As `TModal`.                                                                      |
| `status`           | `TablerColor`             | Unset               | As `TModal`.                                                                      |
| `blur`             | `boolean`                 | `true`              | As `TModal`.                                                                      |
| `centered`         | `boolean`                 | `false`             | As `TModal`.                                                                      |
| `scrollable`       | `boolean`                 | `false`             | As `TModal`.                                                                      |
| `dismissible`      | `boolean`                 | `true`              | As `TModal`: Escape, an outside press and the close button close the modal.       |
| `initialFocus`     | `string \| null`          | The first focusable | A selector inside the modal, as `TModal`; no element exists before it opens.      |

The component renders in the modal body. It closes the modal by emitting `close`, optionally with a result. Declare `close` in its `emits`: otherwise the listener falls through to its root element, where a child component's own `close` event, or a native `close` event from a `<dialog>` root, would close the modal with that event's payload. The footer component receives every key in `props`, so a key it does not declare as a prop falls through to its root element as an attribute; the same holds for the body component. Build `props` keys and values in your own code, never from user data: a fall-through key such as `innerHTML` is set as a DOM property. Escape, an outside press, the close button and `closeAll()` resolve `undefined`. `result` settles once, as the close begins; the modal then fades and leaves the host, or leaves at once when it closed before it rendered. A second close is ignored.

Each call opens at once, above any open modal, so a component opened from a modal's content stacks above it, as nested `TModal`s do: only the top modal takes Tab and Escape, the layers beneath are inert, and closing returns focus to the element that opened each modal. The component renders under the host, so it sees what the host's ancestors provide, not what the caller's do.

Every pending `result` resolves `undefined` when the host unmounts, and `open()` after unmount, or on the server, returns a handle whose `result` is already `undefined`. The server renders the host's slot without modal markup. `useModal()` must be called during a component's setup under a `TModalHost`; without a host it throws `useModal() needs a TModalHost ancestor`. The component that renders `TModalHost` cannot call it itself; call it in a descendant.
