import { afterEach, beforeEach, describe, expect, test } from 'vitest'
import { cleanup, render } from 'vitest-browser-vue'
import { h } from 'vue'
import { TDivider, type DividerAlign } from '../src/index'
import { expectNoAxeViolations } from './support/axe'
import { expectClassContract } from './support/class-contract'

function element(root: Element, selector: string): HTMLElement {
  const found = root.querySelector<HTMLElement>(selector)
  if (!found) throw new Error(`Missing ${selector}`)
  return found
}

describe.each(['light', 'dark'])('%s divider', (theme) => {
  beforeEach(() => {
    document.documentElement.setAttribute('data-bs-theme', theme)
  })
  afterEach(() => {
    cleanup()
    document.documentElement.removeAttribute('data-bs-theme')
  })

  test('plain rule falls back to hr and labels are wrapped ordinary text', async () => {
    const screen = await render(TDivider)
    expect(screen.container.querySelector('hr')).not.toBeNull()
    expect(screen.container.querySelector('.hr-text')).toBeNull()
    for (const label of ['', '   ']) {
      await screen.rerender({ label })
      expect(screen.container.querySelector('hr')).not.toBeNull()
      expect(screen.container.querySelector('.hr-text')).toBeNull()
    }
    const labelled = await render(TDivider, { props: { label: 'Or' } })
    expect(element(labelled.container, 'div.hr-text > span').textContent).toBe('Or')
    expect(labelled.container.querySelector('[role]')).toBeNull()
    const slotted = await render(TDivider, {
      props: { label: 'Unused' },
      slots: { default: () => 'Continue' },
    })
    expect(element(slotted.container, '.hr-text > span').textContent).toBe('Continue')
    expect(slotted.container.querySelector('hr')).toBeNull()
  })

  test('alignment controls the matching pseudo element and invalid alignment stays centred', async () => {
    const props: InstanceType<typeof TDivider>['$props'] = { label: 'Or', align: 'start' }
    const screen = await render(TDivider, { props })
    const root = element(screen.container, '.hr-text')
    expect(root.className).toBe('hr-text hr-text-start')
    expect(getComputedStyle(root, '::before').content).toBe('none')
    await screen.rerender({ align: 'end' })
    expect(root.className).toBe('hr-text hr-text-end')
    expect(getComputedStyle(root, '::after').content).toBe('none')
    for (const align of ['center', 'unknown', 'toString']) {
      await screen.rerender({ align: align as DividerAlign })
      expect(root.className).toBe('hr-text')
      expect(getComputedStyle(root, '::before').content).toBe('""')
      expect(getComputedStyle(root, '::after').content).toBe('""')
    }
    // Inherited function values normalize to no class in Vue; an inherited string pins the guard.
    Object.defineProperty(Object.prototype, 'inheritedDividerAlign', {
      value: 'hr-text-start',
      configurable: true,
    })
    try {
      await screen.rerender({ align: 'inheritedDividerAlign' as DividerAlign })
      expect(root.className).toBe('hr-text')
    } finally {
      Reflect.deleteProperty(Object.prototype, 'inheritedDividerAlign')
    }
  })

  test('plain and labelled dividers pass axe with contrast and the class contract', async () => {
    const screen = await render({ render: () => h('main', [h(TDivider), h(TDivider, { label: 'Or' })]) })
    expectClassContract(screen.container)
    await expectNoAxeViolations(screen.container)
  })
})
