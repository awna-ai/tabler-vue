import '@tabler/core/dist/css/tabler-themes.min.css'
import { afterEach, beforeEach, describe, expect, test } from 'vitest'
import { createTheme } from '../src/index'
import type { ThemeController } from '../src/index'
import { mediaQuery } from './support/theme'

describe.each(['light', 'dark'])('%s theme CSS', (appearance) => {
  let root: HTMLElement
  let controller: ThemeController | undefined
  let originalAttributes: [string, string][]
  beforeEach(() => {
    root = document.documentElement
    originalAttributes = Array.from(root.attributes, (attribute) => [attribute.name, attribute.value])
    for (const attribute of Array.from(root.attributes)) {
      if (attribute.name.startsWith('data-bs-theme')) root.removeAttribute(attribute.name)
    }
    root.setAttribute('data-bs-theme', appearance)
  })
  afterEach(() => {
    controller?.stop()
    for (const attribute of Array.from(root.attributes)) root.removeAttribute(attribute.name)
    for (const [name, value] of originalAttributes) root.setAttribute(name, value)
  })

  test('connects default-root attributes to Tabler computed styles', async () => {
    const primary = getComputedStyle(root).getPropertyValue('--tblr-primary').trim()
    const radius = getComputedStyle(root).getPropertyValue('--tblr-border-radius').trim()
    controller = createTheme({
      storage: null,
      media: mediaQuery(appearance === 'dark').media,
      defaults: { mode: appearance as 'light' | 'dark' },
    })
    await controller.start()
    const colour = getComputedStyle(document.body).color
    controller.update({ primary: 'red' })
    expect(getComputedStyle(root).getPropertyValue('--tblr-primary').trim()).not.toBe(primary)
    expect(getComputedStyle(document.body).color).toBe(colour)
    controller.update({ radius: '0' })
    expect(getComputedStyle(root).getPropertyValue('--tblr-border-radius').trim()).not.toBe(radius)
    controller.update({ mode: appearance === 'dark' ? 'light' : 'dark' })
    expect(getComputedStyle(document.body).color).not.toBe(colour)
  })
})
