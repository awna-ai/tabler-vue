---
title: Async state
since: '@tabler/core 1.6.0'
---

# Async state

`TAsyncState` displays loading, empty, error or ready content. It performs no fetching. Import it and the `AsyncState` type from `tabler-vue`.

## Props

| Prop          | Type                                         | Default             | Meaning                                                                       |
| ------------- | -------------------------------------------- | ------------------- | ----------------------------------------------------------------------------- |
| `state`       | `'loading' \| 'empty' \| 'error' \| 'ready'` | Required            | Selects the visible state.                                                    |
| `error`       | `string`                                     | Locale `loadFailed` | The error message, rendered as text.                                          |
| `retrying`    | `boolean`                                    | `false`             | Shows a spinner and prevents retry events while keeping the button focusable. |
| `keepContent` | `boolean`                                    | `false`             | Shows default content below an error. It affects only the error state.        |
| `emptyTitle`  | `string`                                     | Locale `noResults`  | The empty block's title.                                                      |
| `emptyText`   | `string`                                     | —                   | Optional text below the empty title.                                          |

## Events

| Event   | Payload | Meaning                                                              |
| ------- | ------- | -------------------------------------------------------------------- |
| `retry` | None    | Requests another attempt. It does not fire while `retrying` is true. |

## Slots

| Slot           | Scope                                                     | Meaning                                                                                           |
| -------------- | --------------------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| `default`      | —                                                         | Content for ready, and for error with `keepContent`.                                              |
| `loading`      | —                                                         | Replaces the loading skeleton and status text.                                                    |
| `empty`        | —                                                         | Replaces the whole empty block.                                                                   |
| `empty-action` | —                                                         | Actions below the empty title and optional text.                                                  |
| `error`        | `{ error: string, retry: () => void, retrying: boolean }` | Replaces the error alert. `error` is the resolved message; `retry` emits only while not retrying. |
| `illustration` | —                                                         | An illustration inside the default empty block.                                                   |

## Loading

<Demo name="async-state" />

<<< @/examples/async-state.vue

The default skeleton has three placeholder lines hidden from assistive technology. A visually hidden `role="status"` announces the locale's `loading` text. The root has `aria-busy="true"` only while loading. The default slot is absent in this state, even with `keepContent`. A custom loading slot supplies its own status announcement.

## Empty

```vue
<TAsyncState state="empty" empty-title="No drafts" empty-text="Create a draft to begin.">
  <template #empty-action>
    <button type="button" @click="createDraft">Create draft</button>
  </template>
</TAsyncState>
```

The title defaults to the locale's `noResults`. The subtitle, illustration wrapper and action wrapper appear only when their prop or slot is supplied. Illustrations come only through the `illustration` slot; the library includes no illustration assets.

## Error

```vue
<TAsyncState state="error" :error="message" :retrying="retrying" keep-content @retry="reload">
  <DraftList :drafts="drafts" />
</TAsyncState>
```

The default error message is the locale's `loadFailed` (`Something went wrong.`), and the button uses `retry` (`Retry`). Messages are text, including strings containing HTML. The default error has `role="alert"` and replaces the default slot unless `keepContent` is true. With `keepContent`, the alert appears above the content.

Click, Enter and Space on Retry emit the event. While retrying, the button uses `aria-disabled="true"` instead of native `disabled`, retains keyboard focus, ignores activation and shows an assistive-technology-hidden spinner. A custom error slot owns its alert semantics and focus treatment; its `retry` callback keeps the event guard.

## Ready

```vue
<TAsyncState state="ready">
  <DraftList :drafts="drafts" />
</TAsyncState>
```

Only the default slot appears inside the root. No `aria-busy` attribute remains. All built-in strings use the [configuration provider](../guide/config.md).
