import { themeBases, themeFonts, themeModes, themePrimaries, themeRadii } from './tokens.js'
import type { ThemePatch, ThemeState } from './types.js'

function includes<T extends string>(values: readonly T[], value: unknown): value is T {
  const strings: readonly string[] = values
  return typeof value === 'string' && strings.includes(value)
}

function object(value: unknown): value is Record<string, unknown> {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) return false
  const prototype: unknown = Object.getPrototypeOf(value)
  return prototype === Object.prototype || prototype === null
}

/** Returns only supported state fields from untrusted data. */
export function validateState(value: unknown): Partial<ThemeState> | null {
  try {
    if (!object(value)) return null
    const { mode, primary, base, font, radius } = value
    const state: Partial<ThemeState> = {}
    if (includes(themeModes, mode)) state.mode = mode
    if (includes(themePrimaries, primary)) state.primary = primary
    if (includes(themeBases, base)) state.base = base
    if (includes(themeFonts, font)) state.font = font
    if (includes(themeRadii, radius)) state.radius = radius
    return state
  } catch {
    return null
  }
}

/** Validates changes, preserving `null` to unset optional settings. */
export function validatePatch(value: unknown): ThemePatch {
  const patch: ThemePatch = { ...validateState(value) }
  try {
    if (object(value)) {
      for (const key of ['primary', 'base', 'font', 'radius'] as const) {
        if (value[key] === null) patch[key] = null
      }
    }
  } catch {
    return {}
  }
  return patch
}

/** Applies a validated patch; `null` removes an optional setting. */
export function applyPatch(state: ThemeState, patch: ThemePatch): ThemeState {
  const next = { ...state }
  if (patch.mode !== undefined) next.mode = patch.mode
  for (const key of ['primary', 'base', 'font', 'radius'] as const) {
    if (patch[key] === null) Reflect.deleteProperty(next, key)
    else if (patch[key] !== undefined) Object.assign(next, { [key]: patch[key] })
  }
  return next
}
