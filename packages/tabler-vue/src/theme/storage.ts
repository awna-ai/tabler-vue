import type { ThemeState, ThemeStorage } from './types.js'

/** Creates a lazy JSON storage adapter; the default key is `tabler-vue.theme`. */
export function localStorageTheme(
  key = 'tabler-vue.theme',
  store?: Pick<Storage, 'getItem' | 'setItem'>,
): ThemeStorage {
  return {
    load() {
      const item = (store ?? globalThis.localStorage).getItem(key)
      if (item === null) return null
      try {
        return JSON.parse(item) as ThemeState | null
      } catch {
        throw new Error('The stored theme is not valid JSON')
      }
    },
    save(state) {
      ;(store ?? globalThis.localStorage).setItem(key, JSON.stringify(state))
    },
  }
}
