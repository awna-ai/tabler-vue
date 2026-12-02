// Load Tabler's own Strength source, bundled at our build, never its whole bundle.
import type { TablerWidget, TablerWidgetClass } from './use-tabler-widget.js'

/** The level a `TPasswordStrength` shows; `null` while the password is empty. */
export type TPasswordStrengthLevel = 'weak' | 'fair' | 'good' | 'strong'

// A type alias, not an interface, so it is assignable to Bootstrap's config record. Every option is given: `input` is
// always null, so the meter rates only the password field beside it, never one a `data-bs-input` attribute names.
export type StrengthConfig = {
  input: null
  minLength: number
  messages: Record<TPasswordStrengthLevel, string>
  weights: Record<StrengthRule, number>
  thresholds: number[]
  scorer: null
}

/** The rules Tabler's built-in scoring gives a point each. */
type StrengthRule =
  | 'minLength'
  | 'extraLength'
  | 'longPassword'
  | 'lowercase'
  | 'uppercase'
  | 'numbers'
  | 'special'
  | 'multipleSpecial'

// Tabler's own defaults, passed explicitly with the other options, so an attribute on the meter (`data-bs-weights`,
// `data-bs-thresholds`, `data-bs-config`) can never change how a password is rated.
export const strengthRules = Object.freeze({
  weights: Object.freeze({
    minLength: 1,
    extraLength: 1,
    longPassword: 1,
    lowercase: 1,
    uppercase: 1,
    numbers: 1,
    special: 1,
    multipleSpecial: 1,
  }),
  thresholds: Object.freeze([2, 4, 6]),
})

// Declared here so the built declarations never name Tabler's source module (ADR-002).
export interface StrengthInstance extends TablerWidget {
  readonly level: TPasswordStrengthLevel | null
  evaluate(): void
}

let loaded: TablerWidgetClass<StrengthInstance, StrengthConfig> | undefined

export async function loadStrength(): Promise<TablerWidgetClass<StrengthInstance, StrengthConfig>> {
  if (loaded) return loaded
  const { default: Strength } = await import('@tabler/core/js/src/strength')
  // Tabler's dispose leaves the level it drew: the filled segments, the spoken value and the level's word. A new
  // instance on the same meter (new options) would then take that word for the text to show while the field is
  // empty. Clear the drawing first, so each instance starts from an empty meter. One subclass serves every component,
  // so `getInstance` and test spies see one class.
  class ClearingStrength extends Strength {
    override dispose(): void {
      if ((this._element as HTMLElement | null) !== null) {
        this._level = null
        this._render(null)
      }
      super.dispose()
    }
  }
  loaded ??= ClearingStrength
  return loaded
}
