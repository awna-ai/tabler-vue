// `v-autosize`: a textarea that grows with its content, through Tabler's own Autosize widget.
import type { ObjectDirective } from 'vue'
import { loadAutosize } from './autosize.js'
import { createWidgetDirective } from './widget-directive.js'

/**
 * Grows a textarea with its content and shrinks it back when text is removed. `v-autosize` and `v-autosize="true"`
 * turn it on; `v-autosize="false"` leaves the textarea alone. A failure to start dispatches a `load-error` event on
 * the textarea, with the reason in `event.detail`.
 */
export const vAutosize: ObjectDirective<HTMLTextAreaElement, boolean | undefined> = createWidgetDirective({
  load: loadAutosize,
  config: (value: boolean | undefined) => (value === false ? null : {}),
  // Tabler measures on `input`; a value the app sets is not an input event, so measure after each render.
  updated: (instance) => {
    instance.update()
  },
})
