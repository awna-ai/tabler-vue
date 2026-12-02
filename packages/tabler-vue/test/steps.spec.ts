import { afterEach, beforeEach, describe, expect, test } from 'vitest'
import { cleanup, render } from 'vitest-browser-vue'
import { h } from 'vue'
import { TSteps, TStep, type StepsColor } from '../src/index'
import { stepsColors } from '../src/tokens/steps'
import { expectNoAxeViolations } from './support/axe'
import { expectClassContract } from './support/class-contract'

function element(root: Element, selector: string): HTMLElement {
  const found = root.querySelector<HTMLElement>(selector)
  if (!found) throw new Error(`Missing ${selector}`)
  return found
}

const children = () => [
  h(TStep, null, () => 'Account'),
  h(TStep, { active: true }, () => 'Payment'),
  h(TStep, null, () => 'Complete'),
]

describe.each(['light', 'dark'])('%s steps', (theme) => {
  beforeEach(() => {
    document.documentElement.setAttribute('data-bs-theme', theme)
  })
  afterEach(() => {
    cleanup()
    document.documentElement.removeAttribute('data-bs-theme')
  })

  test('steps remain direct list children and only the active step is current', async () => {
    const screen = await render(TSteps, { slots: { default: children } })
    const list = element(screen.container, 'ol.steps')
    expect(list.querySelectorAll(':scope > li.step-item')).toHaveLength(3)
    expect(list.children).toHaveLength(3)
    expect([...list.children].map((item) => item.className)).toEqual([
      'step-item',
      'step-item active',
      'step-item',
    ])
    expect(list.children[1]?.getAttribute('aria-current')).toBe('step')
    expect(list.querySelectorAll('[aria-current]')).toHaveLength(1)
  })

  test('counter vertical and label configure the list', async () => {
    const screen = await render(TSteps, {
      props: { counter: true, vertical: true, label: 'Checkout' },
      slots: { default: children },
    })
    const list = element(screen.container, 'ol.steps.steps-counter.steps-vertical')
    expect(list.getAttribute('aria-label')).toBe('Checkout')
    const content = getComputedStyle(element(list, 'li'), '::before').content
    expect(content).not.toBe('""')
    expect(content).not.toBe('none')
    // CSSOM may retain the counter expression rather than serialize its rendered glyph.
    expect(content === '"1"' || content.includes('counter(steps)')).toBe(true)
  })

  test('blank labels emit no accessible name', async () => {
    const props: InstanceType<typeof TSteps>['$props'] = {}
    const screen = await render(TSteps, { props })
    for (const label of ['', '   ']) {
      await screen.rerender({ label })
      expect(element(screen.container, 'ol').hasAttribute('aria-label')).toBe(false)
    }
  })

  test('only palette colours apply and upcoming dots use the disabled colour', async () => {
    const props: InstanceType<typeof TSteps>['$props'] = {}
    const screen = await render(TSteps, { props, slots: { default: children } })
    const list = element(screen.container, '.steps')
    for (const color of Object.keys(stepsColors) as StepsColor[]) {
      await screen.rerender({ color })
      expect(list.className).toBe(`steps steps-${color}`)
      expectClassContract(list)
    }
    for (const color of ['primary', 'success', 'toString']) {
      await screen.rerender({ color: color as StepsColor })
      expect(list.className).toBe('steps')
    }
    // Inherited function values normalize to no class in Vue; an inherited string pins the guard.
    Object.defineProperty(Object.prototype, 'inheritedStepsColor', { value: 'steps-red', configurable: true })
    try {
      await screen.rerender({ color: 'inheritedStepsColor' as StepsColor })
      expect(list.className).toBe('steps')
    } finally {
      Reflect.deleteProperty(Object.prototype, 'inheritedStepsColor')
    }
    await screen.rerender({ color: 'red' })
    const probe = document.createElement('span')
    probe.style.background = 'var(--tblr-red)'
    screen.container.append(probe)
    const red = getComputedStyle(probe).backgroundColor
    expect(getComputedStyle(element(list, 'li:first-child'), '::before').backgroundColor).toBe(red)
    expect(getComputedStyle(element(list, 'li:last-child'), '::before').backgroundColor).not.toBe(red)
  })

  test.each([{}, { counter: true }, { vertical: true }])(
    'variant %j passes axe and class contract',
    async (props) => {
      const screen = await render({ render: () => h('main', [h(TSteps, props, children)]) })
      expectClassContract(screen.container)
      await expectNoAxeViolations(screen.container, { rules: { 'color-contrast': { enabled: false } } })
    },
  )
})
