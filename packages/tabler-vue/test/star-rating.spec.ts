import { afterEach, beforeEach, describe, expect, test } from 'vitest'
import { cleanup, render } from 'vitest-browser-vue'
import { h } from 'vue'
import { TStarRating, TConfigProvider, tablerColors, type TablerColor } from '../src/index'
import { expectNoAxeViolations } from './support/axe'
import { expectClassContract } from './support/class-contract'

function element(root: Element, selector: string): HTMLElement {
  const found = root.querySelector<HTMLElement>(selector)
  if (!found) throw new Error(`Missing ${selector}`)
  return found
}

describe.each(['light', 'dark'])('%s star-rating', (theme) => {
  beforeEach(() => {
    document.documentElement.setAttribute('data-bs-theme', theme)
  })
  afterEach(() => {
    cleanup()
    document.documentElement.removeAttribute('data-bs-theme')
  })

  test('stars clamp values, round fills and fall back from invalid maximums', async () => {
    const props: InstanceType<typeof TStarRating>['$props'] & { id: string } = { value: 3, id: 'reviews' }
    const screen = await render(TStarRating, { props })
    const root = element(screen.container, 'span.stars[role="img"]')
    expect(root.id).toBe('reviews')
    expect(root.children).toHaveLength(5)
    expect([...root.children].map((star) => star.tagName)).toEqual(Array(5).fill('svg'))
    expect([...root.children].map((star) => star.getAttribute('aria-hidden'))).toEqual(Array(5).fill('true'))
    expect([...root.children].map((star) => star.getAttribute('focusable'))).toEqual(Array(5).fill('false'))
    expect([...root.children].map((star) => star.getAttribute('class'))).toEqual([
      'icon star text-yellow icon-filled',
      'icon star text-yellow icon-filled',
      'icon star text-yellow icon-filled',
      'icon star',
      'icon star',
    ])
    for (const [max, count] of [
      [10, 10],
      [0, 5],
      [11, 5],
      [2.5, 5],
      [NaN, 5],
      [Infinity, 5],
    ] as const) {
      await screen.rerender({ max })
      expect(root.children).toHaveLength(count)
    }
    for (const [value, filled] of [
      [3.5, 4],
      [3.4, 3],
      [9, 5],
      [-2, 0],
      [NaN, 0],
      [Infinity, 0],
    ] as const) {
      await screen.rerender({ max: 5, value })
      expect(root.querySelectorAll('.icon-filled')).toHaveLength(filled)
      if (value === 9) expect(root.getAttribute('aria-label')).toBe('5 out of 5')
    }
  })

  test('name uses shown value, custom label or configured locale', async () => {
    const props: InstanceType<typeof TStarRating>['$props'] = { value: 3.5 }
    const screen = await render(TStarRating, { props })
    const root = element(screen.container, '.stars')
    expect(root.getAttribute('aria-label')).toBe('3.5 out of 5')
    await screen.rerender({ value: 9 })
    expect(root.getAttribute('aria-label')).toBe('5 out of 5')
    await screen.rerender({ value: NaN })
    expect(root.getAttribute('aria-label')).toBe('0 out of 5')
    await screen.rerender({ value: 4.266666666666667 })
    expect(root.getAttribute('aria-label')).toBe('4.3 out of 5')
    expect(root.querySelectorAll('.icon-filled')).toHaveLength(4)
    await screen.rerender({ value: 0.30000000000000004 })
    expect(root.getAttribute('aria-label')).toBe('0.3 out of 5')
    expect(root.querySelectorAll('.icon-filled')).toHaveLength(0)
    await screen.rerender({ label: 'Rated four' })
    expect(root.getAttribute('aria-label')).toBe('Rated four')
    const configured = await render(TConfigProvider, {
      props: { locale: { starRating: '{value}/{max} stars' } },
      slots: { default: () => h(TStarRating, { value: 3.5 }) },
    })
    expect(element(configured.container, '.stars').getAttribute('aria-label')).toBe('3.5/5 stars')
  })

  test.each(['', '   '])('blank label %j uses the default name and passes axe', async (label) => {
    const screen = await render({ render: () => h('main', [h(TStarRating, { value: 3.5, label })]) })
    expect(element(screen.container, '[role="img"]').getAttribute('aria-label')).toBe('3.5 out of 5')
    // Upstream Tabler's palette is outside this behaviour sweep; theme work owns contrast.
    await expectNoAxeViolations(screen.container, { rules: { 'color-contrast': { enabled: false } } })
  })

  test('colour applies only to filled stars and the filled class paints the glyph', async () => {
    const props: InstanceType<typeof TStarRating>['$props'] = { value: 3, color: 'orange' }
    const screen = await render(TStarRating, { props })
    const root = element(screen.container, '.stars')
    expect(root.querySelectorAll('.text-orange')).toHaveLength(3)
    expect(getComputedStyle(element(root, '.icon-filled')).fill).not.toBe('none')
    expect(getComputedStyle(element(root, '.star:not(.icon-filled)')).fill).toBe('none')
    for (const color of tablerColors) {
      await screen.rerender({ color })
      expect([...root.children].map((star) => star.getAttribute('class'))).toEqual([
        `icon star text-${color} icon-filled`,
        `icon star text-${color} icon-filled`,
        `icon star text-${color} icon-filled`,
        'icon star',
        'icon star',
      ])
      expectClassContract(root)
    }
    for (const color of ['unknown', 'constructor', '__proto__', 'toString']) {
      await screen.rerender({ color: color as TablerColor })
      expect(root.querySelectorAll('.icon-filled')).toHaveLength(3)
      expect([...root.children].map((star) => star.getAttribute('class'))).toEqual([
        'icon star icon-filled',
        'icon star icon-filled',
        'icon star icon-filled',
        'icon star',
        'icon star',
      ])
    }
    // An inherited string would become a class if the own-key guard were removed.
    const inheritedColor = 'inheritedStarRatingColor'
    Object.defineProperty(Object.prototype, inheritedColor, { value: 'text-danger', configurable: true })
    try {
      await screen.rerender({ color: inheritedColor as TablerColor })
      expect([...root.querySelectorAll('.icon-filled')].map((star) => star.getAttribute('class'))).toEqual([
        'icon star icon-filled',
        'icon star icon-filled',
        'icon star icon-filled',
      ])
    } finally {
      Reflect.deleteProperty(Object.prototype, inheritedColor)
    }
  })

  test('glyph is exactly the library polygon', async () => {
    const screen = await render(TStarRating, { props: { value: 3 } })
    for (const star of screen.container.querySelectorAll('svg')) {
      expect(star.children).toHaveLength(1)
      expect(star.firstElementChild?.tagName).toBe('polygon')
      expect(star.firstElementChild?.getAttribute('points')).toBe(
        '12 3 14.6 8.9 21 9.3 16.1 13.5 17.6 19.8 12 16.4 6.4 19.8 7.9 13.5 3 9.3 9.4 8.9',
      )
    }
  })

  test.each([0, 3.5, 5])('rating %s passes axe and the class contract', async (value) => {
    const screen = await render({ render: () => h('main', [h(TStarRating, { value })]) })
    expectClassContract(screen.container)
    // Upstream Tabler's palette is outside this behaviour sweep; theme work owns contrast.
    await expectNoAxeViolations(screen.container, { rules: { 'color-contrast': { enabled: false } } })
  })
})
