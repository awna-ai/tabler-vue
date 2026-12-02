import type { Ref } from 'vue'
import type {
  ResolvedThemeMode,
  ThemeBase,
  ThemeFont,
  ThemeMode,
  ThemePrimary,
  ThemeRadius,
} from './tokens.js'

/** The validated selection; absent optional settings leave Tabler defaults in effect. */
export interface ThemeState {
  mode: ThemeMode
  primary?: ThemePrimary
  base?: ThemeBase
  font?: ThemeFont
  radius?: ThemeRadius
}

/** Changes selected settings; `null` unsets optional settings, but cannot unset mode. */
export type ThemePatch = {
  mode?: ThemeMode
  primary?: ThemePrimary | null
  base?: ThemeBase | null
  font?: ThemeFont | null
  radius?: ThemeRadius | null
}

/** Loads a saved selection and saves the full current state, synchronously or asynchronously. */
export interface ThemeStorage {
  load(): ThemeState | null | Promise<ThemeState | null>
  save(state: ThemeState): void | Promise<void>
}

/** The system preference and change-listener seam used by auto mode. */
export interface ThemeMediaQuery {
  readonly matches: boolean
  addEventListener(type: 'change', listener: (event: { readonly matches: boolean }) => void): void
  removeEventListener(type: 'change', listener: (event: { readonly matches: boolean }) => void): void
}

/** Options for the root, defaults, media, mirrors and persistence. */
export interface CreateThemeOptions {
  root?: HTMLElement
  /** `null` disables persistence; by default localStorage uses `tabler-vue.theme`. */
  storage?: ThemeStorage | null
  defaults?: Partial<ThemeState>
  /** Copied names must match `data-[a-z][a-z0-9-]*`; the `data-bs-theme` prefix is reserved. */
  mirror?: readonly string[]
  media?: ThemeMediaQuery
}

/** Readonly theme state and the explicit start, update and stop lifecycle. */
export interface ThemeController {
  readonly theme: Readonly<Ref<Readonly<ThemeState>>>
  readonly resolved: Readonly<Ref<ResolvedThemeMode>>
  readonly error: Readonly<Ref<Error | null>>
  start(): Promise<void>
  update(patch: ThemePatch): void
  stop(): void
}
