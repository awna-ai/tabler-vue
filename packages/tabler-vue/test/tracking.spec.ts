import { afterEach, beforeEach, describe, expect, test } from 'vitest'
import { cleanup, render } from 'vitest-browser-vue'
import { h } from 'vue'
import { TTracking, tablerColors, type TablerColor } from '../src/index'
import { expectNoAxeViolations } from './support/axe'
import { expectClassContract } from './support/class-contract'

function element(root: Element, selector: string): HTMLElement {
  const found = root.querySelector<HTMLElement>(selector)
  if (!found) throw new Error(`Missing ${selector}`)
  return found
}

describe.each(['light', 'dark'])('%s tracking', (theme) => {
  beforeEach(() => {
    document.documentElement.setAttribute('data-bs-theme', theme)
  })
  afterEach(() => {
    cleanup()
    document.documentElement.removeAttribute('data-bs-theme')
  })

  const blocks = [
    { title: 'Up', color: 'success' },
    { title: 'Down', color: 'danger' },
    { title: 'No data' },
  ] as const

  test('markup preserves list items, hidden titles, squares and forwarded attributes', async () => {
    const props: InstanceType<typeof TTracking>['$props'] & { id: string } = {
      blocks,
      label: 'Uptime',
      id: 'uptime',
    }
    const screen = await render(TTracking, { props })
    const root = element(screen.container, 'div.tracking[role="list"][aria-label="Uptime"]')
    expect(root.id).toBe('uptime')
    expect(root.children).toHaveLength(3)
    expect([...root.children].map((child) => child.tagName)).toEqual(['DIV', 'DIV', 'DIV'])
    expect([...root.children].map((child) => child.getAttribute('role'))).toEqual([
      'listitem',
      'listitem',
      'listitem',
    ])
    expect([...root.children].map((child) => child.className)).toEqual([
      'tracking-block bg-success',
      'tracking-block bg-danger',
      'tracking-block',
    ])
    expect([...root.children].map((child) => child.getAttribute('title'))).toEqual(['Up', 'Down', 'No data'])
    expect([...root.children].map((child) => element(child, '.visually-hidden').textContent)).toEqual([
      'Up',
      'Down',
      'No data',
    ])
    expect(root.classList.contains('tracking-squares')).toBe(false)
    await screen.rerender({ squares: true })
    expect(root.classList.contains('tracking-squares')).toBe(true)
    await screen.rerender({ blocks: [] })
    expect(root.children).toHaveLength(0)
  })

  test('colours use only own map entries', async () => {
    const props: InstanceType<typeof TTracking>['$props'] = {
      label: 'Uptime',
      blocks: tablerColors.map((color) => ({ title: color, color })),
    }
    const screen = await render(TTracking, { props })
    const root = element(screen.container, '.tracking')
    expect([...root.children].map((child) => child.className)).toEqual(
      tablerColors.map((color) => `tracking-block bg-${color}`),
    )
    expectClassContract(root)
    for (const color of ['unknown', 'constructor', '__proto__', 'toString']) {
      await screen.rerender({ blocks: [{ title: 'No data', color: color as TablerColor }] })
      expect(root.firstElementChild?.className).toBe('tracking-block')
    }
    // An inherited string would become a class if the own-key guard were removed.
    const inheritedColor = 'inheritedTrackingColor'
    Object.defineProperty(Object.prototype, inheritedColor, { value: 'bg-danger', configurable: true })
    try {
      await screen.rerender({ blocks: [{ title: 'No data', color: inheritedColor as TablerColor }] })
      expect(root.firstElementChild?.className).toBe('tracking-block')
    } finally {
      Reflect.deleteProperty(Object.prototype, inheritedColor)
    }
  })

  test('squares have equal dimensions and plain blocks are 24px tall', async () => {
    const screen = await render({
      render: () =>
        h('div', { style: 'width: 300px' }, [
          h(TTracking, {
            blocks: Array.from({ length: 5 }, () => ({ title: 'Up' })),
            label: 'Uptime',
            squares: true,
          }),
          h(TTracking, { blocks, label: 'API' }),
        ]),
    })
    for (const block of screen.container.querySelectorAll('.tracking-squares > .tracking-block')) {
      const { width, height } = block.getBoundingClientRect()
      expect(width).toBeGreaterThan(0)
      expect(Math.abs(width - height)).toBeLessThanOrEqual(1)
    }
    for (const block of screen.container.querySelectorAll(
      '.tracking:not(.tracking-squares) > .tracking-block',
    ))
      expect(Math.abs(block.getBoundingClientRect().height - 24)).toBeLessThanOrEqual(1)
  })

  test.each([false, true])('squares=%s passes axe and the class contract', async (squares) => {
    const screen = await render({
      render: () => h('main', [h(TTracking, { blocks, label: 'Uptime', squares })]),
    })
    expectClassContract(screen.container)
    // Upstream Tabler's palette is outside this behaviour sweep; theme work owns contrast.
    await expectNoAxeViolations(screen.container, { rules: { 'color-contrast': { enabled: false } } })
  })
})
