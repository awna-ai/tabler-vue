import { afterEach, beforeEach, describe, expect, test } from 'vitest'
import { cleanup, render } from 'vitest-browser-vue'
import { h } from 'vue'
import { TLegend, TLegendList, tablerColors, type TablerColor, type LegendSize } from '../src/index'
import { expectNoAxeViolations } from './support/axe'
import { expectClassContract } from './support/class-contract'

function element(root: Element, selector: string): HTMLElement {
  const found = root.querySelector<HTMLElement>(selector)
  if (!found) throw new Error(`Missing ${selector}`)
  return found
}

describe.each(['light', 'dark'])('%s legend', (theme) => {
  beforeEach(() => {
    document.documentElement.setAttribute('data-bs-theme', theme)
  })
  afterEach(() => {
    cleanup()
    document.documentElement.removeAttribute('data-bs-theme')
  })

  test('markup renders optional label, value, unit and modifiers', async () => {
    const props: InstanceType<typeof TLegend>['$props'] & { id: string } = {
      label: 'Storage',
      color: 'blue',
      value: 1234,
      unit: 'GB',
      id: 'storage',
    }
    const screen = await render(TLegend, { props })
    const root = element(screen.container, 'span.legend.legend-blue')
    expect(root.id).toBe('storage')
    expect([...root.children].map((child) => child.tagName)).toEqual(['SPAN', 'SPAN', 'SPAN'])
    expect(root.children[0]?.className).toBe('legend-dot')
    expect(root.children[0]?.getAttribute('aria-hidden')).toBe('true')
    expect(root.children[1]?.textContent).toBe('Storage')
    expect(root.children[2]?.className).toBe('legend-value')
    expect(root.children[2]?.textContent).toBe('1234 GB')
    expect(element(root, '.legend-unit').textContent).toBe('GB')
    await screen.rerender({ value: '1,234', off: true, size: 'lg' })
    expect(element(root, '.legend-value').textContent).toBe('1,234 GB')
    expect(root.classList.contains('legend-off')).toBe(true)
    expect(root.classList.contains('legend-lg')).toBe(true)
    await screen.rerender({ size: 'unknown' as LegendSize, unit: undefined })
    expect(root.classList.contains('legend-lg')).toBe(false)
    expect(root.querySelector('.legend-unit')).toBeNull()
    await screen.rerender({ value: undefined })
    expect(root.querySelector('.legend-value')).toBeNull()
    await screen.rerender({ label: undefined })
    expect(root.children).toHaveLength(1)
  })

  test('slots replace label and value while preserving the unit', async () => {
    const screen = await render(TLegend, {
      props: { label: 'Unused', value: 1234, unit: 'GB' },
      slots: { default: () => 'Storage', value: () => '1,234' },
    })
    const root = element(screen.container, '.legend')
    expect(root.children[1]?.textContent).toBe('Storage')
    expect(element(root, '.legend-value').textContent).toBe('1,234 GB')
    expect(root.textContent).not.toContain('Unused')
    const onlySlots = await render(TLegend, { slots: { default: () => 'API', value: () => '99%' } })
    expect(element(onlySlots.container, '.legend').children).toHaveLength(3)
    expect(element(onlySlots.container, '.legend-value').textContent).toBe('99%')
  })

  test('dot inherits the root colour and off overrides it', async () => {
    const props: InstanceType<typeof TLegend>['$props'] = { label: 'API', color: 'red' }
    const screen = await render(TLegend, { props })
    const root = element(screen.container, '.legend')
    const dot = element(root, '.legend-dot')
    const probe = document.createElement('span')
    probe.style.background = 'var(--tblr-red)'
    screen.container.append(probe)
    const red = getComputedStyle(probe).backgroundColor
    expect(getComputedStyle(dot).backgroundColor).toBe(red)
    await screen.rerender({ off: true })
    expect(getComputedStyle(dot).backgroundColor).not.toBe(red)
    for (const color of tablerColors) {
      await screen.rerender({ color })
      expect(root.classList.contains(`legend-${color}`)).toBe(true)
      expectClassContract(root)
    }
    for (const color of ['unknown', 'constructor', '__proto__', 'toString']) {
      await screen.rerender({ color: color as TablerColor, off: false })
      expect(root.className).toBe('legend')
    }
    // An inherited string would become a class if the own-key guard were removed.
    const inheritedColor = 'inheritedLegendColor'
    Object.defineProperty(Object.prototype, inheritedColor, { value: 'legend-danger', configurable: true })
    try {
      await screen.rerender({ color: inheritedColor as TablerColor })
      expect(root.className).toBe('legend')
    } finally {
      Reflect.deleteProperty(Object.prototype, inheritedColor)
    }
  })

  test('list keeps legends as direct children and draws only the second divider', async () => {
    const props: InstanceType<typeof TLegendList>['$props'] & { id: string } = { id: 'metrics' }
    const screen = await render(TLegendList, {
      props,
      slots: { default: () => [h(TLegend, { label: 'API' }), h(TLegend, { label: 'Storage' })] },
    })
    const root = element(screen.container, 'div.legend-list')
    expect(root.id).toBe('metrics')
    expect([...root.children].map((child) => child.className)).toEqual(['legend', 'legend'])
    expect(root.className).toBe('legend-list')
    await screen.rerender({ vertical: true, divided: true })
    expect(root.className).toBe('legend-list legend-list-vertical legend-list-divided')
    expect(getComputedStyle(element(root, '.legend:first-child'), '::before').content).toBe('none')
    expect(getComputedStyle(element(root, '.legend:nth-child(2)'), '::before').content).toBe('""')
  })

  test('large value occupies the second grid row', async () => {
    const screen = await render(TLegend, { props: { label: 'Storage', value: 1234, unit: 'GB', size: 'lg' } })
    expect(element(screen.container, '.legend-value').getBoundingClientRect().top).toBeGreaterThanOrEqual(
      element(screen.container, '.legend-dot').getBoundingClientRect().bottom,
    )
  })

  test('divided list passes axe and the class contract', async () => {
    const screen = await render({
      render: () =>
        h('main', [
          h(TLegendList, { divided: true }, () => [
            h(TLegend, { label: 'API', value: 99, unit: '%', color: 'red' }),
            h(TLegend, { label: 'Storage', value: 1234, unit: 'GB', off: true }),
            h(TLegend, { label: 'Reviews', value: 42, size: 'lg' }),
          ]),
        ]),
    })
    expectClassContract(screen.container)
    // Upstream Tabler's palette is outside this behaviour sweep; theme work owns contrast.
    await expectNoAxeViolations(screen.container, { rules: { 'color-contrast': { enabled: false } } })
  })
})
