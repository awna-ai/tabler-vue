// `useConfetti`: fires Tabler's own confetti from a call.
import {
  getCurrentScope,
  onScopeDispose,
  shallowRef,
  toValue,
  type MaybeRefOrGetter,
  type ShallowRef,
} from 'vue'
import { loadConfetti, type ConfettiConfig, type ConfettiInstance } from './confetti.js'
import { sameConfig, snapshotConfig, type TablerWidgetClass } from './use-tabler-widget.js'

/**
 * Tabler's confetti options; any left out keep Tabler's defaults. Each number is kept within the bounds given here
 * (a value that is not a number is left out), because Tabler checks only that it is a number: an infinite count would
 * hang the page, and a speed of 0 would keep the canvas and its animation on the page for good.
 */
export interface ConfettiOptions {
  /** How many pieces one burst pours out, 1 to 1000. Tabler's default: 220. */
  count?: number | undefined
  /** How long pieces keep pouring, in milliseconds, 100 to 10000. Default: 3500. */
  duration?: number | undefined
  /** How fast the pour thins out, 0.1 to 20; higher is a sharper splash at the start. Default: 3.5. */
  decay?: number | undefined
  /** The share of the viewport's height, at the bottom, where pieces fade out, 0 to 0.9. Default: 0.15. */
  fade?: number | undefined
  /** A multiplier for the fall speed, 0.1 to 20. Default: 1. */
  speed?: number | undefined
  /** The pieces' colours, as CSS colours. Default: Tabler's palette, read from the theme at each burst. */
  colors?: readonly string[] | undefined
}

export interface UseConfettiReturn {
  /**
   * Pours a burst of confetti over the page; a burst while one pours restarts the pour. Nothing is drawn when the
   * user prefers reduced motion. Resolves once the burst has started, or has been skipped; it never rejects.
   */
  burst(): Promise<void>
  /** Stops pouring; pieces already falling still land. */
  stop(): void
  /** Why the widget failed to load or start, or `undefined`. */
  error: Readonly<ShallowRef<unknown>>
}

// The bounds each number is kept within; see ConfettiOptions.
const bounds = {
  count: [1, 1000],
  duration: [100, 10_000],
  decay: [0.1, 20],
  fade: [0, 0.9],
  speed: [0.1, 20],
} as const satisfies Record<string, readonly [number, number]>

function bounded(value: number | undefined, [low, high]: readonly [number, number]): number | undefined {
  if (typeof value !== 'number' || Number.isNaN(value)) return undefined
  return Math.min(high, Math.max(low, value))
}

function toConfig(options: ConfettiOptions): ConfettiConfig {
  const config: ConfettiConfig = {}
  for (const key of ['count', 'duration', 'decay', 'fade', 'speed'] as const) {
    const value = bounded(options[key], bounds[key])
    if (value !== undefined) config[key] = value
  }
  if (options.colors !== undefined) config.colors = [...options.colors]
  return config
}

/**
 * Fires Tabler's confetti from a call: `const { burst } = useConfetti()`, then `burst()` from a click. The widget
 * loads on the first burst, in the browser only. When the calling component unmounts (or the effect scope stops),
 * the widget is disposed; pieces already falling still land, then Tabler removes its canvas. Called with no active
 * effect scope (outside `setup`, or after an `await` in a hand-written async `setup()`), it is never disposed.
 */
export function useConfetti(options: MaybeRefOrGetter<ConfettiOptions> = {}): UseConfettiReturn {
  const error = shallowRef<unknown>(undefined)
  let active = true
  let loading: Promise<TablerWidgetClass<ConfettiInstance, ConfettiConfig>> | undefined
  let loadFailed = false
  let element: HTMLElement | undefined
  let instance: ConfettiInstance | null = null
  let failed = false
  let liveConfig: unknown

  function dispose(): void {
    const previous = instance
    instance = null
    previous?.dispose()
  }

  function create(Widget: TablerWidgetClass<ConfettiInstance, ConfettiConfig>, config: ConfettiConfig): void {
    // The events Tabler fires go to an element of our own, never in the page.
    element ??= document.createElement('span')
    try {
      instance = Widget.getOrCreateInstance(element, config) as ConfettiInstance
      failed = false
      error.value = undefined
    } catch (reason) {
      instance = null
      try {
        Widget.getInstance(element)?.dispose()
      } catch {
        // Preserve the creation error even if half-built cleanup also fails.
      }
      failed = true
      error.value = reason
    }
    liveConfig = snapshotConfig(config)
  }

  // Runs once the chunk has loaded; the scope may have ended while it loaded.
  function start(Widget: TablerWidgetClass<ConfettiInstance, ConfettiConfig>): void {
    if (!active) return
    try {
      const config = toConfig(toValue(options))
      // A live instance, or a failed create, with structurally equal options is kept: a failure is retried only for
      // new options.
      const settled = instance !== null || failed
      if (!settled || !sameConfig(config, liveConfig)) {
        dispose()
        create(Widget, config)
      }
      // Tabler scales the fall to the viewport's height, so in a viewport with none (a hidden frame) no piece would
      // ever land.
      if (window.innerHeight <= 0) return
      instance?.burst()
      if (instance) error.value = undefined
    } catch (reason) {
      // Options that cannot be read, or a burst that throws: reported, never an unhandled rejection from a click.
      error.value = reason
    }
  }

  function loadFailedWith(reason: unknown): void {
    loadFailed = true
    if (active) error.value = reason
  }

  async function burst(): Promise<void> {
    // Nothing on the server, after the scope has ended, or once the chunk has failed to load.
    if (!active || loadFailed || typeof document === 'undefined') return
    let Widget: TablerWidgetClass<ConfettiInstance, ConfettiConfig>
    try {
      Widget = await (loading ??= loadConfetti())
    } catch (reason) {
      loadFailedWith(reason)
      return
    }
    start(Widget)
  }

  function stop(): void {
    instance?.stop()
  }

  if (getCurrentScope()) {
    onScopeDispose(() => {
      active = false
      dispose()
    })
  }

  return { burst, stop, error }
}
