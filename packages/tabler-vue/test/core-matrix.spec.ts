import css from '@tabler/core/dist/css/tabler.css?raw'
import minimumCss from 'tabler-core-min/dist/css/tabler.css?raw'
import { expect, test } from 'vitest'

// Set by the test config from TABLER_VUE_CORE: the CI matrix leg this run belongs to.
declare const __TABLER_VUE_CORE__: string

const banner = (text: string | null | undefined) => /Tabler v(\d+\.\d+\.\d+) /.exec(text ?? '')?.[1]

function pageStylesheetVersion(): string | undefined {
  const styles = [...document.querySelectorAll('style')].map((style) => style.textContent)
  return banner(styles.find((text) => banner(text) !== undefined))
}

test('the @tabler/core under test belongs to the matrix leg', () => {
  const minimum = banner(minimumCss)
  expect(minimum).toBe('1.6.0')
  if (__TABLER_VUE_CORE__ === 'min') {
    expect(banner(css)).toBe(minimum)
    expect(pageStylesheetVersion()).toBe(minimum)
  } else {
    expect(__TABLER_VUE_CORE__).toBe('latest')
    expect(banner(css)).not.toBe(minimum)
    expect(pageStylesheetVersion()).toBe(banner(css))
  }
})
