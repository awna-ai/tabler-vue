import { afterEach, beforeEach, describe, expect, test } from 'vitest'
import { cleanup, render } from 'vitest-browser-vue'
import { h } from 'vue'
import { TConfigProvider, TStatTile, tablerColors, type TablerColor, type StatTileChange } from '../src/index'
import { expectNoAxeViolations } from './support/axe'
import { expectClassContract } from './support/class-contract'

function element(root: Element, selector: string): HTMLElement {
  const found = root.querySelector<HTMLElement>(selector)
  if (!found) throw new Error(`Missing ${selector}`)
  return found
}
const slots = {
  icon: () => h('svg', { 'aria-hidden': 'true', width: '24', height: '24' }),
  breakdown: () => h('p', 'Paid orders'),
  sparkline: () => h('div', { 'data-test': 'spark' }, 'Trend'),
}

describe.each(['light', 'dark'])('%s stat tile', (theme) => {
  beforeEach(() => {
    document.documentElement.setAttribute('data-bs-theme', theme)
  })
  afterEach(() => {
    cleanup()
    document.documentElement.removeAttribute('data-bs-theme')
  })

  test('markup renders text with tabular figures and omits absent optional content', async () => {
    const props: InstanceType<typeof TStatTile>['$props'] & { id: string } = {
      label: 'Revenue',
      value: '$1,234.50',
      id: 'revenue',
    }
    const screen = await render(TStatTile, { props })
    const root = element(screen.container, '.card')
    expect(root.tagName).toBe('DIV')
    expect(root.id).toBe('revenue')
    expect(element(root, '.card-body > .row.g-3.align-items-center > .col > .subheader').textContent).toBe(
      'Revenue',
    )
    const value = element(root, '.h1.mb-0')
    expect(value.textContent).toBe('$1,234.50')
    expect(getComputedStyle(value).fontVariantNumeric).toBe('tabular-nums')
    for (const selector of ['.card-status-start', '.avatar', '.badge', '.mt-3', '.text-secondary'])
      expect(root.querySelector(selector)).toBeNull()
    expect(root.hasAttribute('aria-busy')).toBe(false)
    await screen.rerender({ value: 1234.5, sub: 'This month' })
    expect(value.textContent).toBe('1234.5')
    expect(element(root, '.text-secondary').textContent).toBe('This month')
  })

  test('explicit undefined optional props omit the strip, badge and sub text', async () => {
    const sub: string | undefined = undefined
    const tone: TablerColor | undefined = undefined
    const change: StatTileChange | undefined = undefined
    const screen = await render({
      render: () => h(TStatTile, { label: 'Revenue', value: 100, sub, tone, change }),
    })
    for (const selector of ['.card-status-start', '.badge', '.text-secondary'])
      expect(screen.container.querySelector(selector)).toBeNull()
  })

  test('change is a light badge beside the value and ignores invalid tones', async () => {
    const props: InstanceType<typeof TStatTile>['$props'] = {
      label: 'Revenue',
      value: 100,
      change: { text: '+8%', tone: 'green' },
    }
    const screen = await render(TStatTile, { props })
    const badge = element(screen.container, '.badge.bg-green-lt')
    expect(badge.textContent).toBe('+8%')
    expect(screen.container.querySelectorAll('.badge')).toHaveLength(1)
    expect(badge.parentElement).toBe(element(screen.container, '.h1').parentElement)
    expect(badge.parentElement?.className).toBe('d-flex flex-wrap align-items-baseline gap-2')
    for (const tone of ['unknown', 'constructor', '__proto__', 'toString']) {
      await screen.rerender({ change: { text: '+8%', tone: tone as TablerColor } })
      expect(element(screen.container, '.badge').className).toBe('badge')
    }
  })

  test('tone colors the start strip and optional avatar using only own map keys', async () => {
    const props: InstanceType<typeof TStatTile>['$props'] = { label: 'Revenue', value: 100, tone: 'red' }
    const screen = await render(TStatTile, { props, slots: { icon: slots.icon } })
    const root = element(screen.container, '.card')
    expect(root.firstElementChild?.className).toBe('card-status-start bg-red')
    expect(root.firstElementChild?.tagName).toBe('DIV')
    expect(element(root, '.col-auto > .avatar.bg-red-lt').querySelector('svg')).not.toBeNull()
    const untinted = await render(TStatTile, {
      props: { label: 'Revenue', value: 100 },
      slots: { icon: slots.icon },
    })
    expect(element(untinted.container, '.avatar').className).toBe('avatar')
    for (const tone of ['unknown', 'constructor', '__proto__', 'toString']) {
      await screen.rerender({ tone: tone as TablerColor })
      expect(root.querySelector('.card-status-start')).toBeNull()
      expect(element(root, '.avatar').className).toBe('avatar')
    }
    for (const tone of tablerColors) {
      await screen.rerender({ tone })
      expect(root.firstElementChild?.className).toBe(`card-status-start bg-${tone}`)
      expect(element(root, '.avatar').className).toBe(`avatar bg-${tone}-lt`)
      expectClassContract(root)
    }
  })

  test('loading keeps label and icon, hides content and clears busy on rerender', async () => {
    const screen = await render(TStatTile, {
      props: {
        label: 'Revenue',
        value: '1,234',
        sub: 'This month',
        change: { text: '+8%', tone: 'green' },
        loading: true,
      },
      slots,
    })
    const root = element(screen.container, '.card')
    const body = element(root, '.card-body')
    expect(body.getAttribute('aria-busy')).toBe('true')
    expect(root.hasAttribute('aria-busy')).toBe(false)
    expect(element(root, '.subheader').textContent).toBe('Revenue')
    expect(root.querySelector('.avatar svg')).not.toBeNull()
    expect(element(root, '.placeholder-glow').getAttribute('aria-hidden')).toBe('true')
    expect([...root.querySelectorAll('.placeholder')].map((line) => line.className)).toEqual([
      'placeholder col-6',
      'placeholder col-8',
    ])
    const status = element(root, '.visually-hidden[role="status"]')
    expect(status.parentElement).toBe(root)
    expect(status.nextElementSibling).toBe(body)
    expect(status.textContent).toBe('Loading')
    for (const text of ['1,234', '+8%', 'This month', 'Paid orders', 'Trend'])
      expect(root.textContent).not.toContain(text)
    for (const selector of ['.badge', '.text-secondary', '.mt-3', '[data-test="spark"]'])
      expect(root.querySelector(selector)).toBeNull()
    const noSub = await render(TStatTile, { props: { label: 'Open orders', value: 42, loading: true } })
    expect(noSub.container.querySelectorAll('.placeholder')).toHaveLength(1)
    await noSub.unmount()
    await screen.rerender({ loading: false })
    expect(root.hasAttribute('aria-busy')).toBe(false)
    expect(root.querySelector('.placeholder-glow')).toBeNull()
    expect(body.hasAttribute('aria-busy')).toBe(false)
    expect(element(root, '[role="status"]')).toBe(status)
    expect(status.textContent).toBe('')
    expect(element(root, '.h1').textContent).toBe('1,234')
    expect(element(root, '.badge').textContent).toBe('+8%')
    expect(element(root, '.text-secondary').textContent).toBe('This month')
    expect(element(root, '.mt-3').textContent).toBe('Paid orders')
    expect(element(root, '[data-test="spark"]').textContent).toBe('Trend')
  })

  test('loading status uses the configured locale', async () => {
    const screen = await render(TConfigProvider, {
      props: { locale: { loading: 'Waiting' } },
      slots: { default: () => h(TStatTile, { label: 'Revenue', value: 100, loading: true }) },
    })
    expect(element(screen.container, '[role="status"]').textContent).toBe('Waiting')
  })

  test('breakdown follows the row and sparkline is the last child without a wrapper', async () => {
    const screen = await render(TStatTile, { props: { label: 'Revenue', value: 100 }, slots })
    const root = element(screen.container, '.card')
    const body = element(root, '.card-body')
    expect(body.children[0]?.classList.contains('row')).toBe(true)
    expect(body.children[1]?.className).toBe('mt-3')
    expect(body.children[1]?.textContent).toBe('Paid orders')
    expect(root.lastElementChild).toBe(element(root, '[data-test="spark"]'))
    expect(root.lastElementChild?.previousElementSibling).toBe(body)
  })

  test.each([false, true])('loading=%s passes axe and the class contract', async (loading) => {
    const screen = await render({
      render: () =>
        h('main', [
          h(
            TStatTile,
            {
              label: 'Revenue',
              value: 100,
              sub: 'This month',
              tone: 'red',
              change: { text: '+8%', tone: 'green' },
              loading,
            },
            slots,
          ),
        ]),
    })
    expectClassContract(screen.container)
    // Upstream Tabler's palette is outside this behaviour sweep; theme work owns contrast.
    await expectNoAxeViolations(screen.container, { rules: { 'color-contrast': { enabled: false } } })
  })
})
