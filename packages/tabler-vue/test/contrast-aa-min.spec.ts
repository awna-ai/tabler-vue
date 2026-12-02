import { beforeAll, expect, test } from 'vitest'
import { defineContrastSuite } from './support/contrast-matrix'
import { resolveColor, srgb } from './support/contrast'

// Set by the test config from TABLER_VUE_CORE: the CI matrix leg this run belongs to.
declare const __TABLER_VUE_CORE__: string

function stylesheetTexts(): string[] {
  return [...document.querySelectorAll('style')].map((element) => element.textContent)
}

function latestStylesheets(): Element[] {
  return [...document.querySelectorAll('style, link')].filter((element) =>
    ['data-vite-dev-id', 'href'].some((attribute) => {
      const value = element.getAttribute(attribute) ?? ''
      if (value.includes('@tabler+core@1.7.5')) return true
      // The resolved minimum-version path also contains the generic package path.
      if (value.includes('@tabler+core@1.6.0') || value.includes('/tabler-core-min/')) return false
      return value.includes('@tabler/core/dist')
    }),
  )
}

beforeAll(async () => {
  for (const element of latestStylesheets()) element.remove()
  await import('tabler-core-min/dist/css/tabler.css')
  await import('../extras.css')
})

test('uses only the minimum supported stylesheet', () => {
  const root = document.documentElement
  root.setAttribute('data-bs-theme', 'dark')
  try {
    expect(root.classList.contains('tv-contrast-aa')).toBe(false)
    expect(srgb(resolveColor(root, 'var(--tblr-muted)'))).toEqual(srgb('oklch(55.55% 0 0deg)'))
    expect(stylesheetTexts().filter((text) => text.includes('Tabler v1.7.5'))).toEqual([])
    // On the CI `min` leg the setup file's stylesheet is 1.6.0 too.
    expect(stylesheetTexts().filter((text) => text.includes('Tabler v1.6.0'))).toHaveLength(
      __TABLER_VUE_CORE__ === 'min' ? 2 : 1,
    )
  } finally {
    root.removeAttribute('data-bs-theme')
  }
})

defineContrastSuite('1.6.0')
