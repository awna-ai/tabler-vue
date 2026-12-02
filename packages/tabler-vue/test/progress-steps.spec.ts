import { afterEach, beforeEach, describe, expect, test } from 'vitest'
import { cleanup, render } from 'vitest-browser-vue'
import { h } from 'vue'
import { TProgressSteps, TConfigProvider, tablerColors, type TablerColor } from '../src/index'
import { expectNoAxeViolations } from './support/axe'
import { expectClassContract } from './support/class-contract'

function element(root: Element, selector: string): HTMLElement {
  const found = root.querySelector<HTMLElement>(selector)
  if (!found) throw new Error(`Missing ${selector}`)
  return found
}

describe.each(['light', 'dark'])('%s progress-steps', (theme) => {
  beforeEach(() => {
    document.documentElement.setAttribute('data-bs-theme', theme)
  })
  afterEach(() => {
    cleanup()
    document.documentElement.removeAttribute('data-bs-theme')
  })

  test('completed pills and accessible values agree', async () => {
    const screen = await render(TProgressSteps, { props: { total: 4, value: 2 } })
    const root = element(screen.container, 'div.progress-steps[role="progressbar"]')
    expect(root.getAttribute('aria-valuemin')).toBe('0')
    expect(root.getAttribute('aria-valuemax')).toBe('4')
    expect(root.getAttribute('aria-valuenow')).toBe('2')
    expect(root.getAttribute('aria-label')).toBe('2 of 4 steps')
    expect([...root.children].map((item) => item.className)).toEqual([
      'progress-steps-item bg-primary',
      'progress-steps-item bg-primary',
      'progress-steps-item',
      'progress-steps-item',
    ])
    expect(getComputedStyle(element(root, ':scope > :first-child')).backgroundColor).not.toBe(
      getComputedStyle(element(root, ':scope > :nth-child(3)')).backgroundColor,
    )
  })

  test('counts round clamp cap and reject non-finite input', async () => {
    const screen = await render(TProgressSteps, { props: { total: 4, value: 2 } })
    const root = element(screen.container, '.progress-steps')
    for (const [total, value, count, completed] of [
      [4, 9, 4, 4],
      [4, -1, 4, 0],
      [4, NaN, 4, 0],
      [4, Infinity, 4, 0],
      [4, 1.6, 4, 2],
      [0, 2, 1, 1],
      [NaN, 2, 1, 1],
      [Infinity, 2, 1, 1],
      [80, 2, 50, 2],
      [2.4, 2, 2, 2],
    ] as const) {
      await screen.rerender({ total, value })
      expect(root.children).toHaveLength(count)
      expect(root.querySelectorAll('.bg-primary')).toHaveLength(completed)
      expect(root.getAttribute('aria-valuemax')).toBe(String(count))
      expect(root.getAttribute('aria-valuenow')).toBe(String(completed))
      expect(root.getAttribute('aria-label')).toBe(`${String(completed)} of ${String(count)} steps`)
    }
  })

  test('every colour maps and invalid colours fall back to primary', async () => {
    const props: InstanceType<typeof TProgressSteps>['$props'] = { total: 4, value: 2 }
    const screen = await render(TProgressSteps, { props })
    const root = element(screen.container, '.progress-steps')
    for (const color of tablerColors) {
      await screen.rerender({ color })
      expect(root.children[0]?.className).toBe(`progress-steps-item bg-${color}`)
      expectClassContract(root)
    }
    for (const color of ['unknown', 'toString', '__proto__']) {
      await screen.rerender({ color: color as TablerColor })
      expect(root.children[0]?.className).toBe('progress-steps-item bg-primary')
    }
  })

  test('label overrides and blank labels fall back to configured text', async () => {
    const screen = await render(TProgressSteps, { props: { total: 4, value: 2, label: 'Setup' } })
    const root = element(screen.container, '.progress-steps')
    expect(root.getAttribute('aria-label')).toBe('Setup')
    await screen.rerender({ label: '   ' })
    expect(root.getAttribute('aria-label')).toBe('2 of 4 steps')
    const configured = await render(TConfigProvider, {
      props: { locale: { progressSteps: 'Step {value}/{total}' } },
      slots: { default: () => h(TProgressSteps, { total: 4, value: 2 }) },
    })
    expect(element(configured.container, '.progress-steps').getAttribute('aria-label')).toBe('Step 2/4')
  })

  test('progress passes axe and the class contract', async () => {
    const screen = await render({ render: () => h('main', [h(TProgressSteps, { total: 4, value: 2 })]) })
    expectClassContract(screen.container)
    await expectNoAxeViolations(screen.container)
  })
})
