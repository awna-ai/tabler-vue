import themeCss from '@tabler/core/dist/css/tabler-themes.css?raw'
import { expect, test } from 'vitest'
import { themeBases, themeFonts, themeModes, themePrimaries, themeRadii } from '../src/index'

test('keeps every token in the installed Tabler selector contract', () => {
  expect(themeModes).toEqual(['light', 'dark', 'auto'])
  for (const [key, values] of [
    ['primary', themePrimaries],
    ['base', themeBases],
    ['font', themeFonts],
    ['radius', themeRadii],
  ] as const) {
    for (const value of values) {
      const escaped = value.replaceAll('.', '\\.')
      expect(themeCss).toMatch(
        new RegExp(`\\[data-bs-theme-${key}=(?:"${escaped}"|'${escaped}'|${escaped})\\]`),
      )
    }
  }
})
