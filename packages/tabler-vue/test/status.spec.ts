import { afterEach, beforeEach, describe, expect, test } from 'vitest'
import { cleanup, render } from 'vitest-browser-vue'
import { h } from 'vue'
import { TStatus, TStatusDot, tablerColors, type TablerColor } from '../src/index'
import { expectNoAxeViolations } from './support/axe'
import { expectClassContract } from './support/class-contract'

function element(root: Element, selector: string): HTMLElement {
  const found = root.querySelector<HTMLElement>(selector)
  if (!found) throw new Error(`Missing ${selector}`)
  return found
}

describe.each(['light', 'dark'])('%s status', (theme) => {
  beforeEach(() => {
    document.documentElement.setAttribute('data-bs-theme', theme)
  })
  afterEach(() => {
    cleanup()
    document.documentElement.removeAttribute('data-bs-theme')
  })

  test('status colours use only own literal entries and default to secondary', async () => {
    const props: InstanceType<typeof TStatus>['$props'] = {}
    const screen = await render(TStatus, { props, slots: { default: () => 'Online' } })
    const root = element(screen.container, 'span.status')
    expect(root.textContent).toBe('Online')
    expect(root.className).toBe('status')
    expect(root.querySelector('.status-dot')).toBeNull()
    const defaultColor = getComputedStyle(root).color
    await screen.rerender({ color: 'green' })
    expect(root.className).toBe('status status-green')
    expect(getComputedStyle(root).color).not.toBe(defaultColor)
    for (const color of tablerColors) {
      await screen.rerender({ color })
      expect(root.className).toBe(`status status-${color}`)
      expectClassContract(root)
    }
    await screen.rerender({ color: 'toString' as TablerColor })
    expect(root.className).toBe('status')
    Object.defineProperty(Object.prototype, 'inheritedStatusColor', {
      value: 'status-green',
      configurable: true,
    })
    try {
      await screen.rerender({ color: 'inheritedStatusColor' as TablerColor })
      expect(root.className).toBe('status')
    } finally {
      Reflect.deleteProperty(Object.prototype, 'inheritedStatusColor')
    }
  })

  test('dots inherit the status colour and only animate when present', async () => {
    const props: InstanceType<typeof TStatus>['$props'] = { color: 'green', dot: true }
    const screen = await render(TStatus, { props, slots: { default: () => 'Online' } })
    const root = element(screen.container, '.status')
    const dot = element(root, 'span.status-dot[aria-hidden="true"]')
    expect(root.firstElementChild).toBe(dot)
    expect(getComputedStyle(dot).backgroundColor).toBe(getComputedStyle(root).color)
    await screen.rerender({ animated: true })
    expect(dot.className).toBe('status-dot status-dot-animated')
    await screen.rerender({ dot: false, lite: true })
    expect(root.querySelector('.status-dot')).toBeNull()
    expect(root.className).toBe('status status-green status-lite')
    expect(root.classList.contains('status-dot-animated')).toBe(false)
  })

  test('standalone dots are hidden unless named and map every colour', async () => {
    const props: InstanceType<typeof TStatusDot>['$props'] = { color: 'red' }
    const screen = await render(TStatusDot, { props })
    const root = element(screen.container, 'span.status-dot.status-red[aria-hidden="true"]')
    expect(root.hasAttribute('role')).toBe(false)
    for (const color of tablerColors) {
      await screen.rerender({ color })
      expect(root.className).toBe(`status-dot status-${color}`)
      expectClassContract(root)
    }
    await screen.rerender({ color: 'toString' as TablerColor, animated: true, label: ' Offline ' })
    expect(root.className).toBe('status-dot status-dot-animated')
    expect(root.getAttribute('role')).toBe('img')
    expect(root.getAttribute('aria-label')).toBe('Offline')
    expect(root.hasAttribute('aria-hidden')).toBe(false)
    Object.defineProperty(Object.prototype, 'inheritedStatusDotColor', {
      value: 'status-red',
      configurable: true,
    })
    try {
      await screen.rerender({ color: 'inheritedStatusDotColor' as TablerColor })
      expect(root.className).toBe('status-dot status-dot-animated')
    } finally {
      Reflect.deleteProperty(Object.prototype, 'inheritedStatusDotColor')
    }
    for (const label of [' ', 5]) {
      await screen.rerender({ label: label as string })
      expect(root.hasAttribute('role')).toBe(false)
      expect(root.hasAttribute('aria-label')).toBe(false)
      expect(root.getAttribute('aria-hidden')).toBe('true')
    }
  })

  test('lite status passes axe with contrast and class contract', async () => {
    const screen = await render({ render: () => h('main', [h(TStatus, { lite: true }, () => 'Online')]) })
    expectClassContract(screen.container)
    await expectNoAxeViolations(screen.container)
  })

  test('tinted statuses and labelled dots pass axe and class contract', async () => {
    const screen = await render({
      render: () =>
        h('main', [
          h(TStatus, null, () => 'Online'),
          ...tablerColors.map((color) => h(TStatus, { color, dot: true, animated: true }, () => 'Online')),
          h(TStatusDot, { color: 'red', label: 'Offline' }),
        ]),
    })
    expectClassContract(screen.container)
    await expectNoAxeViolations(screen.container, { rules: { 'color-contrast': { enabled: false } } })
  })
})
