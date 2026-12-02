import { afterEach, beforeEach, describe, expect, test } from 'vitest'
import { cleanup, render } from 'vitest-browser-vue'
import { h } from 'vue'
import { TSignal, TConfigProvider, tablerColors, type TablerColor, type SignalBars } from '../src/index'
import { expectNoAxeViolations } from './support/axe'
import { expectClassContract } from './support/class-contract'

function element(root: Element, selector: string): HTMLElement {
  const found = root.querySelector<HTMLElement>(selector)
  if (!found) throw new Error(`Missing ${selector}`)
  return found
}

describe.each(['light', 'dark'])('%s signal', (theme) => {
  beforeEach(() => {
    document.documentElement.setAttribute('data-bs-theme', theme)
  })
  afterEach(() => {
    cleanup()
    document.documentElement.removeAttribute('data-bs-theme')
  })

  test('bars and level round, clamp and reject non-finite levels and invalid bars', async () => {
    const props: InstanceType<typeof TSignal>['$props'] & { id: string } = { level: 2, id: 'strength' }
    const screen = await render(TSignal, { props })
    const root = element(screen.container, 'span.signal[role="img"]')
    expect(root.id).toBe('strength')
    expect([...root.children].map((bar) => bar.className)).toEqual([
      'signal-bar active',
      'signal-bar active',
      'signal-bar',
    ])
    for (const [bars, level, count, active] of [
      [5, 4, 5, 4],
      [3, 7, 3, 3],
      [3, -1, 3, 0],
      [3, NaN, 3, 0],
      [3, Infinity, 3, 0],
      [3, 1.6, 3, 2],
      [9, 2, 3, 2],
    ] as const) {
      await screen.rerender({ bars: bars as SignalBars, level })
      expect(root.children).toHaveLength(count)
      expect(root.querySelectorAll('.active')).toHaveLength(active)
      expect(root.getAttribute('aria-label')).toBe(`Signal ${String(active)} of ${String(count)}`)
    }
  })

  test('name uses rounded clamped numbers, a label or configured locale', async () => {
    const props: InstanceType<typeof TSignal>['$props'] = { level: 2 }
    const screen = await render(TSignal, { props })
    const root = element(screen.container, '.signal')
    expect(root.getAttribute('aria-label')).toBe('Signal 2 of 3')
    await screen.rerender({ level: 7 })
    expect(root.getAttribute('aria-label')).toBe('Signal 3 of 3')
    await screen.rerender({ level: 1.6 })
    expect(root.getAttribute('aria-label')).toBe('Signal 2 of 3')
    await screen.rerender({ label: 'Wi-Fi strong' })
    expect(root.getAttribute('aria-label')).toBe('Wi-Fi strong')
    const configured = await render(TConfigProvider, {
      props: { locale: { signal: 'Bars {level}/{bars}' } },
      slots: { default: () => h(TSignal, { level: 2 }) },
    })
    expect(element(configured.container, '.signal').getAttribute('aria-label')).toBe('Bars 2/3')
  })

  test.each(['', '   '])('blank label %j uses the default name and passes axe', async (label) => {
    const screen = await render({ render: () => h('main', [h(TSignal, { level: 2, label })]) })
    expect(element(screen.container, '[role="img"]').getAttribute('aria-label')).toBe('Signal 2 of 3')
    // Upstream Tabler's palette is outside this behaviour sweep; theme work owns contrast.
    await expectNoAxeViolations(screen.container, { rules: { 'color-contrast': { enabled: false } } })
  })

  test('colours use only own map entries', async () => {
    const props: InstanceType<typeof TSignal>['$props'] = { level: 2, bars: 5, color: 'green' }
    const screen = await render(TSignal, { props })
    const root = element(screen.container, '.signal')
    expect(root.className).toBe('signal signal-green')
    for (const color of tablerColors) {
      await screen.rerender({ color })
      expect(root.className).toBe(`signal signal-${color}`)
      expectClassContract(root)
    }
    for (const color of ['unknown', 'constructor', '__proto__', 'toString']) {
      await screen.rerender({ color: color as TablerColor })
      expect(root.className).toBe('signal')
    }
    // An inherited string would become a class if the own-key guard were removed.
    const inheritedColor = 'inheritedSignalColor'
    Object.defineProperty(Object.prototype, inheritedColor, { value: 'signal-danger', configurable: true })
    try {
      await screen.rerender({ color: inheritedColor as TablerColor })
      expect(root.className).toBe('signal')
    } finally {
      Reflect.deleteProperty(Object.prototype, inheritedColor)
    }
  })

  test.each([2, 3, 4, 5] as const)('%s bars fill the content box proportionally', async (bars) => {
    const screen = await render(TSignal, { props: { level: 1, bars } })
    const root = element(screen.container, '.signal')
    const style = getComputedStyle(root)
    const content = root.clientHeight - parseFloat(style.paddingTop) - parseFloat(style.paddingBottom)
    expect(content).toBeGreaterThan(0)
    const children = [...root.children]
    expect(
      Math.abs(element(root, '.signal-bar:last-child').getBoundingClientRect().height - content),
    ).toBeLessThanOrEqual(0.5)
    for (const [index, bar] of children.entries()) {
      expect(
        Math.abs(bar.getBoundingClientRect().height - (content * (index + 1)) / bars),
      ).toBeLessThanOrEqual(0.5)
    }
    expect(getComputedStyle(element(root, '.signal-bar.active')).opacity).toBe('1')
    expect(Number(getComputedStyle(element(root, '.signal-bar:not(.active)')).opacity)).toBeLessThan(0.5)
  })

  test.each([2, 3, 4, 5] as const)('%s bars pass axe and the class contract', async (bars) => {
    const screen = await render({ render: () => h('main', [h(TSignal, { level: 2, bars, color: 'green' })]) })
    expectClassContract(screen.container)
    // Upstream Tabler's palette is outside this behaviour sweep; theme work owns contrast.
    await expectNoAxeViolations(screen.container, { rules: { 'color-contrast': { enabled: false } } })
  })
})
