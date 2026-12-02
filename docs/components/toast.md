# Toast

since: @tabler/core 1.6.0

`TToast` is one notification in Tabler's toast markup. `TToastHost` serves an application or subtree with a positioned, queued stack of toasts. `useToast()` shows a toast on that host from code. Import Tabler's stylesheet in your application.

| Prop          | Type                  | Default    | Meaning                                                                                                                                      |
| ------------- | --------------------- | ---------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| `title`       | `string`              | Unset      | Header text. With a title (or the `header` slot) the toast has a header.                                                                     |
| `meta`        | `string`              | Unset      | Small header text, such as “just now”.                                                                                                       |
| `message`     | `string`              | Unset      | The body text.                                                                                                                               |
| `color`       | `TablerColor`         | Unset      | Tabler's `toast-<color>` text color.                                                                                                         |
| `intent`      | `'status' \| 'alert'` | `'status'` | `status` is announced politely; `alert` interrupts, for errors that need attention now.                                                      |
| `autohide`    | `boolean`             | `true`     | Closes the toast after `delay`.                                                                                                              |
| `delay`       | `number`              | `5000`     | Milliseconds before an autohide close, at least 1000 and at most 2147483647 (the longest timer browsers keep); a non-finite value uses 5000. |
| `dismissible` | `boolean`             | `true`     | Shows a close button and lets Escape close the toast.                                                                                        |

## Model, emits and slots

`v-model:open` is a boolean, defaulting to `false`.

| Emit          | Payload   | Meaning                                                      |
| ------------- | --------- | ------------------------------------------------------------ |
| `update:open` | `boolean` | The close button, Escape or the autohide timer sent `false`. |
| `closed`      | None      | The close fade has finished.                                 |

| Component    | Slot      | Props | Meaning                                        |
| ------------ | --------- | ----- | ---------------------------------------------- |
| `TToast`     | `header`  | None  | Replaces the title text.                       |
| `TToast`     | `default` | None  | Replaces the message.                          |
| `TToastHost` | `default` | None  | The application or subtree served by the host. |

The toast carries `role="status"` with `aria-live="polite"`, or `role="alert"` with `aria-live="assertive"`, and `aria-atomic="true"`. Text props render as text, never as HTML. Without a header, a dismissible toast puts its close button beside the body.

The autohide timer pauses while the pointer is over the toast or focus is inside it, and restarts the full delay once both have left, as Bootstrap's own toast does. Changing `delay` or `autohide` while open restarts or stops the timer. When a toast closes with focus inside it, focus returns to the element it came from, or leaves the toast when that element is gone. The fade follows Bootstrap's `showing` step and is skipped under `prefers-reduced-motion`. No timer starts during server rendering.

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { TToast } from 'tabler-vue'

const open = ref(false)
</script>

<template>
  <button @click="open = true">Save</button>
  <TToast v-model:open="open" title="Drafts" meta="just now" message="Saved 3 drafts." color="success" />
</template>
```

## The host and `useToast`

| Prop        | Type             | Default        | Meaning                                                                                    |
| ----------- | ---------------- | -------------- | ------------------------------------------------------------------------------------------ |
| `placement` | `ToastPlacement` | `'bottom-end'` | `top-start`, `top-center`, `top-end`, `bottom-start`, `bottom-center` or `bottom-end`.     |
| `max`       | `number`         | `3`            | Toasts shown at once; later ones wait their turn. A value below 1 or non-finite shows one. |

The host renders its slot, then a fixed `.toast-container` labelled with `locale.notifications` (`'Notifications'`). Wrap the application or the subtree whose children call `useToast()`.

```vue
<!-- Application root -->
<script setup lang="ts">
import { TToastHost } from 'tabler-vue'
import DraftList from './DraftList.vue'
</script>

<template>
  <TToastHost placement="top-end"><DraftList /></TToastHost>
</template>
```

```vue
<!-- DraftList.vue -->
<script setup lang="ts">
import { useToast } from 'tabler-vue'

const toast = useToast()

async function save() {
  const response = await fetch('/api/drafts', { method: 'POST' })
  if (response.ok) toast.show({ message: 'Saved 3 drafts.', color: 'success' })
  else
    toast.show({
      title: 'Drafts',
      message: 'Could not save.',
      color: 'danger',
      intent: 'alert',
      autohide: false,
    })
}
</script>

<template>
  <button @click="save">Save</button>
</template>
```

`show(options)` takes `ToastOptions`: a required `message`, and optional `title`, `meta`, `color`, `intent`, `autohide`, `delay` and `dismissible`, with the defaults above. It returns a `ToastHandle`: `close()` closes that toast (a waiting one is dropped unseen), and `closed` is a promise that resolves once the toast has left. `clear()` closes every shown toast and drops every waiting one. Toasts show in call order; a waiting toast appears once a shown one has finished its fade. Unmounting the host resolves every `closed`. On the server, or after the host unmounted, `show()` returns a handle that is already closed.

`useToast()` must be called during a component's setup under a `TToastHost`; it throws `useToast() needs a TToastHost ancestor` without one. The component that renders `TToastHost` cannot call it itself; call it in a descendant.

Locale keys: `close` and `notifications`.

## Color contrast

Tabler's `toast-<color>` classes color all of the toast's text on the toast surface. Measured with axe-core against `@tabler/core` 1.7.5's default theme, these fall below WCAG AA's 4.5:1 for normal text: in the light theme `success`, `info`, `warning`, `light`, `azure`, `orange`, `yellow`, `lime`, `green`, `teal` and `cyan`; in the dark theme `primary`, `secondary`, `danger`, `muted`, `blue`, `indigo`, `purple`, `pink` and `red`. The `tv-contrast-aa` class from `tabler-vue/extras.css` does not cover toasts yet. With `@tabler/core` 1.6.0, the header text in the dark theme also falls below 4.5:1; 1.7.5 fixed it.

## Known limits

- While a `TModal` is open, Reka hides the rest of the page from assistive technology (`aria-hidden` on everything outside the dialog). A toast shown then is never announced, and an autohiding one may be gone before the modal closes. Show what needs an answer inside the dialog. A press on a toast, even one that is fading out, does not close an open `TModal` or `TOffcanvas`.
- Each toast enters the page already holding its text. Screen readers reliably announce a new `role="alert"`, but some do not announce a new polite `role="status"` region that arrives already filled. Use `intent: 'alert'` for what must be heard.
- `meta` shows only in the header, so it needs a `title` or the `header` slot.
- Each host is a landmark labelled `locale.notifications`. Use one host per page.
