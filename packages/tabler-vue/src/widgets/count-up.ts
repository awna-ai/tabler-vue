// Load Tabler's own CountUp source, bundled at our build, never its whole bundle.
import type { TablerWidget, TablerWidgetClass } from './use-tabler-widget.js'

// A type alias, not an interface, so it is assignable to Bootstrap's config record. `inView` and `blank` are the
// component's own: Tabler's type check reads only its own keys. The component always passes `autoAnimate: true` and
// starts the count itself when `inView` is off, so the target can be set before anything is counted.
export type CountUpConfig = {
  autoAnimate: true
  startVal: number
  duration: number
  decimalPlaces: number
  useEasing: boolean
  useGrouping: boolean
  separator: string
  decimal: string
  prefix: string
  suffix: string
  format: 'number' | 'time'
  formatter: ((value: number) => string) | null
  inView: boolean
  /** A value that is not a finite number: the widget starts with nothing to count and shows nothing. */
  blank: boolean
}

// Declared here so the built declarations never name Tabler's source module (ADR-002).
export interface CountUpInstance extends TablerWidget {
  start(): void
  /** Counts to a new value: from where it is once counting has started, or when it starts while it waits for view. */
  retarget(value: number): void
}

/**
 * The text Tabler starts from: it reads a number from the element's text, and the target is then set directly. Tabler
 * strips the separator and reads the decimal mark as a point before it parses, so the digit is one that is neither.
 */
export function countUpPlaceholder({
  format,
  separator,
  decimal,
}: Pick<CountUpConfig, 'format' | 'separator' | 'decimal'>): string {
  if (format === 'time') return '0:00'
  return ['0', '1', '2'].find((digit) => digit !== separator && digit !== decimal) ?? '0'
}

/**
 * The plain number, shown on the server, before the widget has loaded and when it has failed: no grouping, the
 * configured decimal mark, and a time as `h:mm` of its rounded minutes. Empty for a value that is not a finite number.
 */
export function countUpPlainText(
  value: number,
  { format, decimal }: Pick<CountUpConfig, 'format' | 'decimal'>,
): string {
  if (!Number.isFinite(value)) return ''
  if (format === 'time') {
    const minutes = Math.round(Math.abs(value))
    const sign = value < 0 && minutes > 0 ? '-' : ''
    return `${sign}${String(Math.floor(minutes / 60))}:${String(minutes % 60).padStart(2, '0')}`
  }
  const plain = String(value)
  return decimal === '.' ? plain : plain.replace('.', decimal)
}

let loaded: TablerWidgetClass<CountUpInstance, CountUpConfig> | undefined

export async function loadCountUp(): Promise<TablerWidgetClass<CountUpInstance, CountUpConfig>> {
  if (loaded) return loaded
  const { default: CountUp } = await import('@tabler/core/js/src/countup')
  // Tabler reads its target back from the element's text, which a separator, a decimal mark or a sign can make it
  // read wrong. The component starts it on a placeholder and sets the target here instead. One subclass serves every
  // component, so `getInstance` and test spies see one class.
  class TargetedCountUp extends CountUp {
    // Declared, not initialised: Tabler's constructor can call `start` before a subclass's fields are set, and an
    // initialiser would then reset what that call recorded.
    declare _targeted: boolean | undefined
    declare _startOwed: boolean | undefined

    // Tabler starts in its constructor where there is no IntersectionObserver, before the target is set, and its
    // observer could fire before it too: either start waits for `retarget`. Once counting, a new value goes to
    // `update`, so a second start would only count the same number again.
    override start(): void {
      if (!this._targeted) {
        this._startOwed = true
        return
      }
      if (!this._started) super.start()
    }

    retarget(value: number): void {
      if (this._started) {
        this.update(value)
        return
      }
      // Not counting yet (still waiting to scroll into view): count to this value when it starts.
      this._endVal = value
      this._targeted = true
      if (this._startOwed) {
        this._startOwed = false
        this.start()
      }
    }

    // Tabler's dispose prints the final number first, and a print that throws (a formatter, an invalid decimal count)
    // would stop it before it unregisters the instance. The component writes the element's text itself before each
    // start and after a failure, so the print is skipped.
    override dispose(): void {
      this._parsed = false
      super.dispose()
    }
  }
  loaded ??= TargetedCountUp
  return loaded
}
