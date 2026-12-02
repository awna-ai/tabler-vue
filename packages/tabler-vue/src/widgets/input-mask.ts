// Load Tabler's own InputMask source, bundled at our build, never its whole bundle.
import type { TablerWidget, TablerWidgetClass } from './use-tabler-widget.js'

// A type alias, not an interface, so it is assignable to Bootstrap's config record. `mask` is an IMask mask: a
// pattern string, a RegExp, `Number`, `Date`, a function or a mask object. Every other key reaches IMask as an option.
export type InputMaskConfig = { mask: unknown; lazy?: boolean } & Record<string, unknown>

// Declared here so the built declarations never name Tabler's source module or IMask's types (ADR-002).
export interface InputMaskInstance extends TablerWidget {
  update(): void
}

// The part of IMask's own instance the loader uses.
interface MaskControl {
  value: string
  readonly displayValue: string
  on(event: 'accept', handler: () => void): unknown
  off(event: 'accept', handler: () => void): unknown
}

function isMaskControl(value: unknown): value is MaskControl {
  return (
    typeof value === 'object' &&
    value !== null &&
    'displayValue' in value &&
    typeof (value as { on?: unknown }).on === 'function' &&
    typeof (value as { off?: unknown }).off === 'function'
  )
}

// IMask's namespace: a function with its `InputMask` control class on it.
function isIMask(value: unknown): boolean {
  return typeof value === 'function' && typeof (value as { InputMask?: unknown }).InputMask === 'function'
}

// Tabler's chunk starts its widget on every `[data-mask]` element of the page when it first loads, with that
// attribute's pattern, and the start rewrites the value before the directive can dispose it. So the directive takes
// both of Tabler's attributes off its own field before loading.
export function stripMaskAttributes(element: HTMLElement): void {
  element.removeAttribute('data-mask')
  element.removeAttribute('data-mask-visible')
}

let loaded: TablerWidgetClass<InputMaskInstance, InputMaskConfig> | undefined

export async function loadInputMask(): Promise<TablerWidgetClass<InputMaskInstance, InputMaskConfig>> {
  // ADR-002: Tabler's InputMask reads IMask only from `window.IMask`. IMask's own module sets that global when it is
  // first imported, over anything already there, so the page's value is read first and put back when it is IMask: a
  // page's own copy is kept, and the page vouches for it. Anything else under that name (nothing, or an element whose
  // id is the name) is replaced, since Tabler's InputMask cannot run on it. Checked on every load, as the Datepicker's.
  const host = window as Window & { IMask?: unknown }
  const own = host.IMask
  const { default: IMask } = await import('imask')
  host.IMask = isIMask(own) ? own : IMask
  if (loaded) return loaded
  const { default: InputMask } = await import('@tabler/core/js/src/input-mask')
  // One subclass serves every element, so `getInstance` and test spies see one class.
  class FieldInputMask extends InputMask {
    // The field's value as the event IMask is about to handle arrived, or null outside such an event. A capture
    // listener on the field runs before its other listeners (Vue's model, then IMask), so it is read first.
    _arrived: string | null = null
    // True while `update()` hands IMask a value, which then reports the change itself.
    _updating = false
    readonly _noteArrival = () => {
      this._arrived = this._element.value
    }
    // Vue's `v-model` read the field before IMask rewrote it, and IMask's `accept` event does not fire when it puts
    // back a key it refused, so once IMask's listener has run, a field that now shows something else is told to the
    // model with one more input event, which IMask's listener sees as no change.
    readonly _tellModel = () => {
      const arrived = this._arrived
      this._arrived = null
      if (arrived !== null && arrived !== this._element.value) this._notify()
    }
    // IMask also changes the field with no input event: undo and redo, the commit on blur, and the end of an IME
    // composition (which TInput's model has just read unformatted).
    readonly _onAccept = () => {
      if (this._arrived === null && !this._updating) this._notify()
    }

    constructor(element: HTMLElement, config?: InputMaskConfig) {
      const field = element as HTMLInputElement
      const before = field.value
      super(element, config)
      const control: unknown = this._mask
      if (!isMaskControl(control)) return
      field.addEventListener('input', this._noteArrival, true)
      field.addEventListener('input', this._tellModel)
      control.on('accept', this._onAccept)
      // Creation formats a value the field already held.
      if (field.value !== before) this._notify()
    }

    _notify(): void {
      this._element.dispatchEvent(new Event('input', { bubbles: true }))
    }

    // The directive's binding is the only source of options: the field's `data-mask`, `data-mask-visible`,
    // `data-bs-config`, `data-bs-*` and `data-tblr-*` attributes are not read.
    override _mergeConfigObj(config?: Record<string, unknown>): Record<string, unknown> {
      return super._mergeConfigObj(config)
    }

    // A value the app sets is written to the field by Vue, not typed, so IMask has not formatted it. While a key is
    // being handled, Vue renders between the field's listeners, before IMask's has run: the field then holds what the
    // user typed, which IMask formats itself (with the caret where it belongs), so it is left alone.
    override update(): void {
      const control: unknown = this._mask
      const field = this._element
      if (this._arrived !== null || !isMaskControl(control) || control.displayValue === field.value) return
      const before = field.value
      this._updating = true
      try {
        control.value = before
      } finally {
        this._updating = false
      }
      if (field.value !== before) this._notify()
    }

    override dispose(): void {
      // Bootstrap's dispose empties every field, so the listeners go first.
      this._element.removeEventListener('input', this._noteArrival, true)
      this._element.removeEventListener('input', this._tellModel)
      const control: unknown = this._mask
      if (isMaskControl(control)) control.off('accept', this._onAccept)
      super.dispose()
    }
  }
  loaded ??= FieldInputMask
  return loaded
}
