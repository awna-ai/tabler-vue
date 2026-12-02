// `v-input-mask`: an input that formats what is typed into a pattern, through Tabler's own InputMask widget.
import type { ObjectDirective } from 'vue'
import { loadInputMask, stripMaskAttributes, type InputMaskConfig } from './input-mask.js'
import { createWidgetDirective } from './widget-directive.js'

/** The directive's value: a pattern string, or IMask's options with the `mask` they apply. */
export type InputMaskValue = string | InputMaskConfig | false | null | undefined

/**
 * Formats what is typed into an input as a pattern, through Tabler's own InputMask widget and IMask, an optional peer
 * the app installs. `v-input-mask="'(000) 000-0000'"` takes a pattern; `v-input-mask="{ mask, lazy: false }"` takes
 * IMask's options, `lazy: false` showing the pattern before anything is typed. An empty pattern, `false` or `null`
 * leaves the input alone. The directive removes `data-mask` and `data-mask-visible` from its input. The input's
 * `v-model` holds the value it shows. A failure to start dispatches a
 * `load-error` event on the input, with the reason in `event.detail`.
 */
export const vInputMask: ObjectDirective<HTMLInputElement, InputMaskValue> = createWidgetDirective({
  load: loadInputMask,
  beforeLoad: stripMaskAttributes,
  config: (value: InputMaskValue): InputMaskConfig | null => {
    const config = typeof value === 'string' ? { mask: value } : value
    if (typeof config !== 'object' || config === null) return null
    if (config.mask === '' || config.mask === null || config.mask === undefined) return null
    // Tabler type-checks `lazy` as a boolean, so an unset one is left out rather than passed as `undefined`.
    if (config.lazy !== undefined) return config
    return Object.fromEntries(Object.entries(config).filter(([key]) => key !== 'lazy')) as InputMaskConfig
  },
  // A value the app sets is written by Vue, not typed: format it after each render.
  updated: (instance) => {
    instance.update()
  },
})
