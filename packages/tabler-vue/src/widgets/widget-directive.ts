// The directive form of useTablerWidget's lifecycle, for a widget that attaches to an element the app renders.
import type { ObjectDirective } from 'vue'
import { sameConfig, snapshotConfig, type TablerWidget, type TablerWidgetClass } from './use-tabler-widget.js'

export interface WidgetDirectiveOptions<I extends TablerWidget, C extends object, V> {
  /** Loads the widget's class; called once per element, on the client, after the element mounts. */
  load: () => Promise<TablerWidgetClass<I, C>>
  /** Runs on the element when it mounts, and after each of its updates until the widget has loaded. */
  beforeLoad?: (element: HTMLElement) => void
  /** The widget's config for a binding value; `null` leaves the element without a widget. */
  config: (value: V) => C | null
  /** Runs with the live instance each time the element's component updates. */
  updated?: (instance: I, element: HTMLElement) => void
}

interface ElementState<I extends TablerWidget, C extends object, V> {
  mounted: boolean
  value: V
  Widget: TablerWidgetClass<I, C> | undefined
  instance: I | null
  // A create that threw, kept until the config changes, so a failure is not retried on every update.
  failed: boolean
  liveConfig: unknown
}

// A directive cannot emit, so a failure is a `load-error` DOM event on the element; a template listens with
// `@load-error` and reads the reason from `event.detail`. It does not bubble.
function reportFailure(element: HTMLElement, reason: unknown): void {
  element.dispatchEvent(new CustomEvent('load-error', { detail: reason }))
}

export function createWidgetDirective<E extends HTMLElement, I extends TablerWidget, C extends object, V>(
  options: WidgetDirectiveOptions<I, C, V>,
): ObjectDirective<E, V> {
  const states = new WeakMap<HTMLElement, ElementState<I, C, V>>()

  function dispose(state: ElementState<I, C, V>): void {
    const previous = state.instance
    state.instance = null
    previous?.dispose()
  }

  function create(
    element: HTMLElement,
    state: ElementState<I, C, V>,
    config: C,
    Widget: TablerWidgetClass<I, C>,
  ): void {
    try {
      // As in useTablerWidget: an instance already on the element is someone else's (Tabler's page scan), and
      // `getOrCreateInstance` would return it with the page's options, so dispose it first.
      Widget.getInstance(element)?.dispose()
      // Bootstrap returns an instance of the class getOrCreateInstance is called on.
      state.instance = Widget.getOrCreateInstance(element, config) as I
      state.failed = false
    } catch (reason) {
      state.instance = null
      try {
        Widget.getInstance(element)?.dispose()
      } catch {
        // Preserve the creation error even if half-built cleanup also fails.
      }
      state.failed = true
      reportFailure(element, reason)
    }
    state.liveConfig = snapshotConfig(config)
  }

  // Bring the element's widget in line with the current binding value.
  function sync(element: HTMLElement, state: ElementState<I, C, V>): void {
    const Widget = state.Widget
    if (!state.mounted || !Widget) return
    const config = options.config(state.value)
    if (config === null) {
      dispose(state)
      state.failed = false
      state.liveConfig = undefined
      return
    }
    // A live instance, or a failed create, with a structurally equal config is left alone.
    const settled = state.instance !== null || state.failed
    if (settled && sameConfig(config, state.liveConfig)) return
    dispose(state)
    create(element, state, config, Widget)
  }

  return {
    mounted(element, binding) {
      const state: ElementState<I, C, V> = {
        mounted: true,
        value: binding.value,
        Widget: undefined,
        instance: null,
        failed: false,
        liveConfig: undefined,
      }
      states.set(element, state)
      options.beforeLoad?.(element)
      options.load().then(
        (Widget) => {
          // `sync` creates nothing once the element has unmounted.
          state.Widget = Widget
          sync(element, state)
        },
        (reason: unknown) => {
          // A chunk that failed to load is not loaded again while the element stays mounted.
          if (state.mounted) reportFailure(element, reason)
        },
      )
    },
    updated(element, binding) {
      const state = states.get(element)
      if (!state) return
      state.value = binding.value
      // A patch before the widget has loaded may put back what `beforeLoad` took off the element.
      if (!state.Widget) options.beforeLoad?.(element)
      sync(element, state)
      if (state.instance) options.updated?.(state.instance, element)
    },
    beforeUnmount(element) {
      const state = states.get(element)
      if (!state) return
      states.delete(element)
      state.mounted = false
      dispose(state)
    },
    // Server rendering adds nothing: the widget starts only on the client.
    getSSRProps() {
      return {}
    },
  }
}
