import { afterAll, afterEach, beforeEach, describe, expect, test } from 'vitest'
import { cleanup, render } from 'vitest-browser-vue'
import '../src/index'
import FixtureBadge from './fixtures/FixtureBadge.vue'
import { expectNoAxeViolations } from './support/axe'

const bodyColors = new Map<string, string>()

afterAll(() => {
  expect(bodyColors.size).toBe(2)
  expect(bodyColors.get('light')).not.toBe(bodyColors.get('dark'))
})

describe.each(['light', 'dark'])('%s theme', (theme) => {
  beforeEach(() => {
    document.documentElement.setAttribute('data-bs-theme', theme)
  })

  afterEach(() => {
    cleanup()
    document.documentElement.removeAttribute('data-bs-theme')
  })

  test('renders a badge with accessible text and literal classes', async () => {
    const screen = await render(FixtureBadge, {
      props: { color: 'primary' },
      slots: { default: 'Ready' },
    })
    const badge = screen.getByText('Ready')
    await expect.element(badge).toHaveTextContent('Ready')
    await expect.element(badge).toHaveClass('badge', 'bg-primary')
    const background = getComputedStyle(badge.element()).backgroundColor
    expect(background).not.toBe('transparent')
    expect(background).not.toBe('rgba(0, 0, 0, 0)')
    bodyColors.set(theme, getComputedStyle(document.body).color)
    await expectNoAxeViolations(screen.container)
  })
})
