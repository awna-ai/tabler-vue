import { readonly, shallowRef } from 'vue'
import { localStorageTheme } from './storage.js'
import type { ResolvedThemeMode } from './tokens.js'
import type { CreateThemeOptions, ThemeController, ThemePatch, ThemeState, ThemeStorage } from './types.js'
import { applyPatch, validatePatch, validateState } from './validation.js'

const attributes = {
  primary: 'data-bs-theme-primary',
  base: 'data-bs-theme-base',
  font: 'data-bs-theme-font',
  radius: 'data-bs-theme-radius',
} as const

/** Creates a root theme controller; `storage: null` disables persistence. */
export function createTheme(options: CreateThemeOptions = {}): ThemeController {
  const mirrors = Array.from(options.mirror ?? [], (name: unknown) => {
    if (
      typeof name !== 'string' ||
      !/^data-[a-z][a-z0-9-]*$/.test(name) ||
      name.startsWith('data-bs-theme')
    ) {
      let label: string
      try {
        label = String(name)
      } catch {
        label = '[unprintable]'
      }
      throw new TypeError('Invalid theme mirror attribute: ' + label)
    }
    return name
  })
  const browser = typeof document !== 'undefined' && typeof window !== 'undefined'
  const defaults: ThemeState = { mode: 'auto', ...validateState(options.defaults) }
  const theme = shallowRef<Readonly<ThemeState>>(Object.freeze({ ...defaults }))
  const error = shallowRef<Error | null>(null)
  const root = browser ? (options.root ?? document.documentElement) : null
  const media = browser
    ? (options.media ??
      (typeof window.matchMedia === 'function' ? window.matchMedia('(prefers-color-scheme: dark)') : null))
    : null
  const storage = browser ? (options.storage === undefined ? localStorageTheme() : options.storage) : null
  const resolve = (): ResolvedThemeMode =>
    theme.value.mode === 'auto' ? (media?.matches ? 'dark' : 'light') : theme.value.mode
  const resolved = shallowRef<ResolvedThemeMode>(resolve())
  let started = false
  let loading = false
  let listening = false
  let generation = 0
  let saveSequence = 0
  let startPromise: Promise<void> | undefined
  let pending: ThemePatch = {}

  function writeAttribute(name: string, value: string | undefined) {
    if (!root) return
    if (value === undefined) {
      if (root.hasAttribute(name)) root.removeAttribute(name)
    } else if (root.getAttribute(name) !== value) root.setAttribute(name, value)
  }

  function write() {
    if (!started) return
    writeAttribute('data-bs-theme', resolved.value)
    for (const key of ['primary', 'base', 'font', 'radius'] as const) {
      writeAttribute(attributes[key], theme.value[key])
    }
    for (const name of mirrors) writeAttribute(name, resolved.value)
  }

  function onMediaChange() {
    resolved.value = resolve()
    write()
  }

  function refresh() {
    resolved.value = resolve()
    const shouldListen = started && theme.value.mode === 'auto'
    if (media && shouldListen !== listening) {
      if (shouldListen) media.addEventListener('change', onMediaChange)
      else media.removeEventListener('change', onMediaChange)
      listening = shouldListen
    }
    write()
  }

  function recordError(reason: unknown) {
    error.value = reason instanceof Error ? reason : new Error('Theme storage failed', { cause: reason })
  }

  function save() {
    if (!storage) return
    const sequence = ++saveSequence
    const run = generation
    function settle(reason?: unknown, failed = false) {
      if (sequence !== saveSequence || generation !== run) return
      if (failed) recordError(reason)
      else error.value = null
    }
    try {
      const result = storage.save(theme.value)
      if (result)
        void Promise.resolve(result).then(
          () => {
            settle()
          },
          (reason: unknown) => {
            settle(reason, true)
          },
        )
      else settle()
    } catch (reason) {
      settle(reason, true)
    }
  }

  function finishLoad(value: unknown, run: number, themeAtStart: Readonly<ThemeState>) {
    if (!started || generation !== run) return
    const merged = applyPatch({ ...themeAtStart, ...validateState(value) }, pending)
    const changed = Object.keys(pending).length > 0
    pending = {}
    loading = false
    error.value = null
    try {
      theme.value = Object.freeze(merged)
    } finally {
      refresh()
      if (changed) save()
    }
  }

  function failLoad(reason: unknown, run: number) {
    if (!started || generation !== run) return
    loading = false
    recordError(reason)
  }

  function start(): Promise<void> {
    if (!browser) return (startPromise ??= Promise.resolve())
    if (started && startPromise) return startPromise
    const themeAtStart = theme.value
    started = true
    loading = true
    const run = ++generation
    let complete!: () => void
    const promise = new Promise<void>((resolveStart) => {
      complete = resolveStart
    })
    startPromise = promise
    refresh()
    let result: ReturnType<ThemeStorage['load']>
    try {
      result = storage?.load() ?? null
    } catch (reason) {
      failLoad(reason, run)
      complete()
      return promise
    }
    function applyLoaded(value: unknown) {
      try {
        finishLoad(value, run, themeAtStart)
      } catch (cause) {
        error.value = new Error('Applying the loaded theme failed', { cause })
      } finally {
        complete()
      }
    }
    if (
      result instanceof Promise ||
      (result !== null && typeof (result as { then?: unknown }).then === 'function')
    ) {
      void Promise.resolve(result).then(applyLoaded, (reason: unknown) => {
        failLoad(reason, run)
        complete()
      })
    } else {
      applyLoaded(result)
    }
    return promise
  }

  function update(patch: ThemePatch) {
    const valid = validatePatch(patch)
    const next = applyPatch(theme.value, valid)
    if (
      next.mode === theme.value.mode &&
      Object.keys(attributes).every(
        (key) => next[key as keyof typeof attributes] === theme.value[key as keyof typeof attributes],
      )
    )
      return
    const previous = theme.value
    if (browser && (!started || loading)) {
      for (const key of ['mode', 'primary', 'base', 'font', 'radius'] as const) {
        if (next[key] !== previous[key]) Object.assign(pending, { [key]: valid[key] })
      }
    }
    theme.value = Object.freeze(next)
    refresh()
    if (started && !loading) {
      pending = {}
      save()
    }
  }

  function stop() {
    if (!browser) return
    started = false
    loading = false
    generation++
    if (listening) media?.removeEventListener('change', onMediaChange)
    listening = false
  }

  return { theme: readonly(theme), resolved: readonly(resolved), error: readonly(error), start, update, stop }
}
