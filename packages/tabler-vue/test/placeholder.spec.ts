import { afterEach, beforeEach, describe, expect, test } from 'vitest'
import { cleanup, render } from 'vitest-browser-vue'
import { h } from 'vue'
import {
  TPlaceholder,
  tablerColors,
  type TablerColor,
  type PlaceholderWidth,
  type PlaceholderSize,
  type PlaceholderAnimation,
} from '../src/index'
import { expectNoAxeViolations } from './support/axe'
import { expectClassContract } from './support/class-contract'

function element(root: Element, selector: string): HTMLElement {
  const found = root.querySelector<HTMLElement>(selector)
  if (!found) throw new Error(`Missing ${selector}`)
  return found
}

describe.each(['light', 'dark'])('%s placeholder', (theme) => {
  beforeEach(() => {
    document.documentElement.setAttribute('data-bs-theme', theme)
  })
  afterEach(() => {
    cleanup()
    document.documentElement.removeAttribute('data-bs-theme')
  })

  test('hidden wrapper, percentage widths and invalid width fallback (16)', async () => {
    const screen = await render({ render: () => h('div', { style: { width: '400px' } }, [h(TPlaceholder)]) })
    const wrapper = element(screen.container, 'div > span')
    const bar = element(wrapper, 'span.placeholder')
    expect(wrapper.getAttribute('aria-hidden')).toBe('true')
    expect(wrapper.className).toBe('')
    expect(bar.className).toBe('placeholder col-12')
    expect(getComputedStyle(bar).display).toBe('inline-block')
    expect(Math.abs(bar.getBoundingClientRect().width - 400)).toBeLessThanOrEqual(1)
    const props: InstanceType<typeof TPlaceholder>['$props'] = { width: 6 }
    const half = await render(TPlaceholder, { props, attrs: { id: 'loading' } })
    const halfWrapper = element(half.container, '#loading')
    const halfBar = element(halfWrapper, '.placeholder')
    half.container.style.width = '400px'
    expect(halfWrapper.tagName).toBe('SPAN')
    expect(halfBar.className).toBe('placeholder col-6')
    expect(Math.abs(halfBar.getBoundingClientRect().width - 200)).toBeLessThanOrEqual(1)
    for (const width of [13, 'toString']) {
      await half.rerender({ width: width as PlaceholderWidth })
      expect(halfBar.className).toBe('placeholder col-12')
    }
    for (const width of [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12] as const) {
      await half.rerender({ width })
      expect(halfBar.className).toBe(`placeholder col-${String(width)}`)
    }
  })

  test('sizes and background colours (17)', async () => {
    const props: InstanceType<typeof TPlaceholder>['$props'] = {}
    const screen = await render(TPlaceholder, { props })
    const bar = element(screen.container, '.placeholder')
    const defaultHeight = parseFloat(getComputedStyle(bar).minHeight)
    const defaultBackground = getComputedStyle(bar).backgroundColor
    await screen.rerender({ color: 'red' })
    expect(bar.className).toBe('placeholder col-12 bg-red')
    expect(getComputedStyle(bar).backgroundColor).not.toBe(defaultBackground)
    const heights = { xs: defaultHeight, sm: defaultHeight, lg: defaultHeight }
    for (const size of ['xs', 'sm', 'lg'] as const) {
      await screen.rerender({ size })
      expect(bar.classList.contains(`placeholder-${size}`)).toBe(true)
      const height = parseFloat(getComputedStyle(bar).minHeight)
      expect(height).not.toBe(defaultHeight)
      heights[size] = height
    }
    expect(heights.xs).toBeLessThan(heights.sm)
    expect(heights.sm).toBeLessThan(defaultHeight)
    expect(defaultHeight).toBeLessThan(heights.lg)
    for (const size of ['md', 'toString'] as const) {
      await screen.rerender({ size: size as PlaceholderSize })
      expect(bar.className).toBe('placeholder col-12 bg-red')
    }
    for (const color of tablerColors) {
      await screen.rerender({ color })
      expect(bar.className).toBe(`placeholder col-12 bg-${color}`)
      expectClassContract(screen.container)
    }
    await screen.rerender({ color: 'toString' as TablerColor })
    expect(bar.className).toBe('placeholder col-12')
  })

  test('animation belongs on the wrapper (18)', async () => {
    const props: InstanceType<typeof TPlaceholder>['$props'] = {}
    const screen = await render(TPlaceholder, { props })
    const root = element(screen.container, 'span[aria-hidden="true"]')
    const bar = element(root, '.placeholder')
    expect(root.className).toBe('')
    await screen.rerender({ animation: 'glow' })
    expect(root.className).toBe('placeholder-glow')
    expect(bar.className).toBe('placeholder col-12')
    // The browser project does not emulate reduced motion. Respect it if a host enables it.
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches)
      expect(getComputedStyle(bar).animationName).toBe('placeholder-glow')
    await screen.rerender({ animation: 'wave' })
    expect(root.className).toBe('placeholder-wave')
    expect(bar.className).toBe('placeholder col-12')
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches)
      expect(getComputedStyle(root).animationName).toBe('placeholder-wave')
    await screen.rerender({ animation: 'toString' as PlaceholderAnimation })
    expect(root.className).toBe('')
  })

  test('axe and class contract for inline skeletons (18)', async () => {
    const screen = await render({
      render: () =>
        h('main', [
          h('p', [
            h(TPlaceholder, { width: 7, animation: 'glow' }),
            ' ',
            h(TPlaceholder, { width: 4, animation: 'glow' }),
            ' ',
            h(TPlaceholder, { width: 6, animation: 'glow' }),
          ]),
          h(TPlaceholder, { animation: 'wave' }),
        ]),
    })
    expectClassContract(screen.container)
    await expectNoAxeViolations(screen.container, {}, { incomplete: true })
  })
})
