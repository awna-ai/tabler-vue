import { afterEach, beforeEach, describe, expect, test } from 'vitest'
import { cleanup, render } from 'vitest-browser-vue'
import { h } from 'vue'
import {
  TSpinner,
  TButton,
  TConfigProvider,
  tablerColors,
  type SpinnerVariant,
  type SpinnerSize,
  type TablerColor,
} from '../src/index'
import { expectNoAxeViolations } from './support/axe'
import { expectClassContract } from './support/class-contract'

function element(root: Element, selector: string): HTMLElement {
  const found = root.querySelector<HTMLElement>(selector)
  if (!found) throw new Error(`Missing ${selector}`)
  return found
}

describe.each(['light', 'dark'])('%s spinner', (theme) => {
  beforeEach(() => {
    document.documentElement.setAttribute('data-bs-theme', theme)
  })
  afterEach(() => {
    cleanup()
    document.documentElement.removeAttribute('data-bs-theme')
  })

  test('variant and small size fallbacks (7)', async () => {
    const props: InstanceType<typeof TSpinner>['$props'] = {}
    const screen = await render(TSpinner, { props })
    const root = element(screen.container, 'span.spinner-border')
    expect(root.getAttribute('role')).toBe('status')
    expect(element(root, 'span.visually-hidden').textContent).toBe('Loading')
    expect(getComputedStyle(root).width).toBe('24px')
    await screen.rerender({ variant: 'grow' })
    expect(root.className).toBe('spinner-grow')
    await screen.rerender({ variant: 'toString' as SpinnerVariant })
    expect(root.className).toBe('spinner-border')
    await screen.rerender({ size: 'sm' })
    expect(root.className).toBe('spinner-border spinner-border-sm')
    expect(getComputedStyle(root).width).toBe('16px')
    await screen.rerender({ variant: 'grow' })
    expect(root.className).toBe('spinner-grow spinner-grow-sm')
    await screen.rerender({ size: 'md' })
    expect(root.className).toBe('spinner-grow')
    await screen.rerender({ size: 'toString' as SpinnerSize })
    expect(root.className).toBe('spinner-grow')
  })

  test('text colours map every colour (8)', async () => {
    const props: InstanceType<typeof TSpinner>['$props'] = {}
    const screen = await render(TSpinner, { props })
    const root = element(screen.container, '.spinner-border')
    const border = getComputedStyle(root).borderTopColor
    await screen.rerender({ color: 'blue' })
    expect(root.className).toBe('spinner-border text-blue')
    expect(getComputedStyle(root).borderTopColor).not.toBe(border)
    for (const color of tablerColors) {
      await screen.rerender({ color })
      expect(root.className).toBe(`spinner-border text-${color}`)
      expectClassContract(root)
    }
    await screen.rerender({ color: 'toString' as TablerColor })
    expect(root.className).toBe('spinner-border')
  })

  test('labels, locale and decorative semantics (9)', async () => {
    const props: InstanceType<typeof TSpinner>['$props'] = { label: '  Saving  ' }
    const screen = await render(TSpinner, { props })
    const root = element(screen.container, '.spinner-border')
    expect(element(root, '.visually-hidden').textContent).toBe('Saving')
    for (const label of ['  ', 5 as unknown as string]) {
      await screen.rerender({ label })
      expect(element(root, '.visually-hidden').textContent).toBe('Loading')
    }
    await screen.rerender({ decorative: true })
    expect(root.getAttribute('aria-hidden')).toBe('true')
    expect(root.hasAttribute('role')).toBe(false)
    expect(root.querySelector('.visually-hidden')).toBeNull()
    const configured = await render(TConfigProvider, {
      props: { locale: { loading: 'Working' } },
      slots: { default: () => h(TSpinner) },
    })
    expect(element(configured.container, '.visually-hidden').textContent).toBe('Working')
  })

  test('axe with contrast and class contract (9)', async () => {
    const screen = await render({
      render: () =>
        h('main', [
          h(TSpinner),
          h(TSpinner, { size: 'sm', variant: 'grow', color: 'blue' }),
          h(TButton, null, () => [h(TSpinner, { decorative: true, size: 'sm' }), 'Save']),
        ]),
    })
    expectClassContract(screen.container)
    await expectNoAxeViolations(screen.container, {}, { incomplete: true })
  })
})
