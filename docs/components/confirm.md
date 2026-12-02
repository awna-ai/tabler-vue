# Confirm

since: @tabler/core 1.6.0

`TConfirm` is a small confirmation dialog for a parent-controlled action, including asynchronous work. `TConfirmHost` serves an application or subtree with queued dialogs. `useConfirm()` asks that host a simple yes-or-no question and returns a `Promise<boolean>`. Import Tabler's stylesheet in your application.

| Prop           | Type          | Default                      | Meaning                                                                                                      |
| -------------- | ------------- | ---------------------------- | ------------------------------------------------------------------------------------------------------------ |
| `title`        | `string`      | Required                     | The dialog's accessible name.                                                                                |
| `message`      | `string`      | Unset                        | Explanatory text in the body, also the dialog's accessible description.                                      |
| `confirmLabel` | `string`      | Required                     | A specific action label, such as “Delete drafts”.                                                            |
| `cancelLabel`  | `string`      | `locale.cancel` (`'Cancel'`) | The Cancel label.                                                                                            |
| `tone`         | `TablerColor` | Unset                        | The status strip color and Confirm button color; without a tone the button is primary and there is no strip. |
| `busy`         | `boolean`     | `false`                      | Disables both buttons and dismissal while showing a loading Confirm button.                                  |
| `error`        | `string`      | Unset                        | Text in an alert inside the body.                                                                            |

## Model, emits and slots

`v-model:open` is a boolean, defaulting to `false`.

| Emit          | Payload   | Meaning                                                          |
| ------------- | --------- | ---------------------------------------------------------------- |
| `update:open` | `boolean` | Cancel requests a close with `false`.                            |
| `confirm`     | None      | The Confirm action was chosen.                                   |
| `cancel`      | None      | Cancel, Escape, an outside press or the close button was chosen. |
| `closed`      | None      | The close fade has finished.                                     |

| Component      | Slot      | Props | Meaning                                        |
| -------------- | --------- | ----- | ---------------------------------------------- |
| `TConfirm`     | None      | None  | The body and actions come from props.          |
| `TConfirmHost` | `default` | None  | The application or subtree served by the host. |

Cancel takes focus first. Confirm never closes the dialog itself: the parent closes it immediately or after asynchronous work succeeds. A parent setting `open` to `false` emits no `cancel` or `confirm` event. Escape and outside presses count as Cancel and are held while `busy`; the close button is absent while busy. If disabling the focused action loses focus, focus moves to the dialog, then returns to Cancel when busy ends.

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { TConfirm } from 'tabler-vue'

const open = ref(false)
const busy = ref(false)
const error = ref('')

async function deleteDrafts() {
  busy.value = true
  error.value = ''
  try {
    const response = await fetch('/api/drafts', { method: 'DELETE' })
    if (!response.ok) throw new Error('Could not delete.')
    open.value = false
  } catch {
    error.value = 'Could not delete. Please try again.'
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <button @click="open = true">Delete drafts</button>
  <TConfirm
    v-model:open="open"
    title="Delete 3 drafts?"
    message="These drafts will be deleted."
    confirm-label="Delete drafts"
    tone="danger"
    :busy="busy"
    :error="error"
    @confirm="deleteDrafts"
  />
</template>
```

## Queued questions

`TConfirmHost` has no props. Wrap the application or the subtree whose children call `useConfirm()`.

```vue
<!-- Application root -->
<script setup lang="ts">
import { TConfirmHost } from 'tabler-vue'
import DraftList from './DraftList.vue'
</script>

<template>
  <TConfirmHost><DraftList /></TConfirmHost>
</template>
```

```vue
<!-- DraftList.vue -->
<script setup lang="ts">
import { useConfirm } from 'tabler-vue'

const { confirm } = useConfirm()

async function deleteDrafts() {
  const accepted = await confirm({
    title: 'Delete 3 drafts?',
    message: 'These drafts will be deleted.',
    confirmLabel: 'Delete drafts',
    tone: 'danger',
  })
  if (accepted) await fetch('/api/drafts', { method: 'DELETE' })
}
</script>

<template>
  <button @click="deleteDrafts">Delete drafts</button>
</template>
```

`ConfirmOptions` contains required `title` and `confirmLabel`, and optional `message`, `cancelLabel` and `tone`. It has no `busy` or `error`; use `TConfirm` directly when the dialog must stay open during an asynchronous action.

Requests queue one at a time in call order. Confirm resolves `true`; Cancel, Escape and outside dismissal resolve `false`. The next dialog opens after the previous one’s close fade, and focus goes back to the caller when the last queued dialog closes. Every pending request resolves `false` when the host unmounts, including queued requests. A retained `confirm()` function called after unmount also resolves `false` immediately. Server requests resolve `false`, and the host renders its slot content without modal markup.

`useConfirm()` must be called during a component's setup under a `TConfirmHost`. `useConfirm()` throws `useConfirm() needs a TConfirmHost ancestor` immediately without a host ancestor. The component that renders `TConfirmHost` cannot call it itself; call it in a descendant. A host provides at component level, so `app.runWithContext()` cannot reach it.
