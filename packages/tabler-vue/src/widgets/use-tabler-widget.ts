// Owns the lifecycle of one of Tabler's own JS widgets.
import {
  onBeforeUnmount,
  onMounted,
  shallowRef,
  toValue,
  triggerRef,
  watch,
  type MaybeRefOrGetter,
  type Ref,
  type ShallowRef,
} from 'vue'

export interface TablerWidget {
  dispose(): void
}

export interface TablerWidgetClass<I extends TablerWidget, C extends object> {
  prototype: I
  getInstance(element: HTMLElement): TablerWidget | null
  getOrCreateInstance(element: HTMLElement, config?: C): TablerWidget
}

function isConfigObject(value: unknown): value is Record<string, unknown> {
  if (value === null || typeof value !== 'object') return false
  const prototype: unknown = Object.getPrototypeOf(value)
  return Array.isArray(value) || prototype === Object.prototype || prototype === null
}

// Structural equality over plain objects and arrays; a pair already being compared counts as equal, so a cyclic
// config terminates.
export function sameConfig(a: unknown, b: unknown, comparing = new Map<object, Set<object>>()): boolean {
  if (Object.is(a, b)) return true
  if (!isConfigObject(a) || !isConfigObject(b) || Array.isArray(a) !== Array.isArray(b)) return false
  const partners = comparing.get(a)
  if (partners?.has(b)) return true
  if (partners) partners.add(b)
  else comparing.set(a, new Set([b]))
  const keys = Object.keys(a)
  return (
    keys.length === Object.keys(b).length &&
    keys.every((key) => Object.hasOwn(b, key) && sameConfig(a[key], b[key], comparing))
  )
}

// Keep a structural snapshot so in-place mutations cannot change the comparison baseline. A cycle in the config is
// kept as the same cycle in the copy.
export function snapshotConfig(value: unknown, copies = new Map<object, unknown>()): unknown {
  if (!isConfigObject(value)) return value
  const existing = copies.get(value)
  if (existing !== undefined) return existing
  // An array copy stays an array; its indices are its own enumerable keys.
  // A null prototype keeps an own `__proto__` key (from `JSON.parse`) a plain property of the copy.
  const copy = (Array.isArray(value) ? [] : Object.create(null)) as Record<string, unknown>
  copies.set(value, copy)
  for (const key of Object.keys(value)) copy[key] = snapshotConfig(value[key], copies)
  return copy
}

export interface TablerWidgetOptions<C extends object> {
  /**
   * Runs right before each create, after any instance already on the element is disposed, with the config the
   * widget is created on: for a widget that reads its starting state from the element, such as CountUp's number.
   */
  beforeCreate?: (element: HTMLElement, config: C) => void
}

export function useTablerWidget<I extends TablerWidget, C extends object>(
  load: () => Promise<TablerWidgetClass<I, C>>,
  el: Readonly<Ref<HTMLElement | null>>,
  config: MaybeRefOrGetter<C>,
  options: TablerWidgetOptions<C> = {},
): {
  instance: Readonly<ShallowRef<I | null>>
  error: Readonly<ShallowRef<unknown>>
} {
  const instance: ShallowRef<I | null> = shallowRef(null)
  const error = shallowRef<unknown>(undefined)
  let mounted = false
  let Widget: TablerWidgetClass<I, C> | undefined

  let liveConfig: unknown
  let liveElement: HTMLElement | null = null

  function dispose() {
    const previous = instance.value
    instance.value = null
    previous?.dispose()
  }

  function create() {
    if (!mounted || !Widget || !el.value) return
    const element = el.value
    const currentConfig = toValue(config)
    try {
      // `create` runs only with no live instance of its own, so an instance already on the element is someone else's:
      // Tabler's page scan arms matching markup when a chunk first loads, with the page's options. `getOrCreateInstance`
      // would return it and skip this config, so dispose it first.
      Widget.getInstance(element)?.dispose()
      options.beforeCreate?.(element, currentConfig)
      // Bootstrap returns an instance of the class getOrCreateInstance is called on.
      instance.value = Widget.getOrCreateInstance(element, currentConfig) as I
      liveConfig = snapshotConfig(currentConfig)
      liveElement = element
      error.value = undefined
    } catch (reason) {
      instance.value = null
      try {
        Widget.getInstance(element)?.dispose()
      } catch {
        // Preserve the creation error even if half-built cleanup also fails.
      }
      liveConfig = snapshotConfig(currentConfig)
      liveElement = element
      const repeated = Object.is(error.value, reason)
      error.value = reason
      // A create that fails again with the same error object is still a new failure for a watcher of `error`.
      if (repeated) triggerRef(error)
    }
  }

  onMounted(async () => {
    mounted = true
    try {
      Widget = await load()
    } catch (reason) {
      error.value = reason
      return
    }
    create()
  })

  watch(
    [el, () => toValue(config)],
    () => {
      if (!mounted || !Widget) return
      if (!el.value) {
        // No element: nothing to create, and a past failure no longer applies to whatever element comes next.
        dispose()
        error.value = undefined
        return
      }
      // A live instance, or a failed create, on the same element with a structurally equal config is left alone, so
      // a failure is retried only when the element or the config changes.
      const settled = instance.value !== null || error.value !== undefined
      if (settled && el.value === liveElement && sameConfig(toValue(config), liveConfig)) return
      dispose()
      create()
    },
    { deep: true },
  )

  onBeforeUnmount(() => {
    mounted = false
    dispose()
  })

  return { instance, error }
}
