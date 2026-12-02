import { afterEach, beforeEach, describe, expect, test } from 'vitest'
import { cleanup, render } from 'vitest-browser-vue'
import { h } from 'vue'
import { TCard, TCardBody, TRibbon, tablerColors, type TablerColor, type RibbonPosition } from '../src/index'
import { expectNoAxeViolations } from './support/axe'
import { expectClassContract } from './support/class-contract'

function element(root: Element, selector: string): HTMLElement {
  const found = root.querySelector<HTMLElement>(selector)
  if (!found) throw new Error(`Missing ${selector}`)
  return found
}
const icon = () =>
  h('svg', { class: 'icon', 'aria-hidden': 'true', viewBox: '0 0 24 24' }, [
    h('path', { d: 'M4 4h16v16H4z' }),
  ])

describe.each(['light', 'dark'])('%s ribbon', (theme) => {
  beforeEach(() => {
    document.documentElement.setAttribute('data-bs-theme', theme)
  })
  afterEach(() => {
    cleanup()
    document.documentElement.removeAttribute('data-bs-theme')
  })

  test('default ribbon hangs beyond the card end without extra classes', async () => {
    const screen = await render({
      render: () =>
        h(TCard, null, () => [h(TRibbon, null, () => 'New'), h(TCardBody, null, () => 'Storage')]),
    })
    const ribbon = element(screen.container, '.card > div.ribbon')
    expect(ribbon.textContent).toBe('New')
    expect(ribbon.className).toBe('ribbon')
    expect(getComputedStyle(ribbon).position).toBe('absolute')
    expect(ribbon.getBoundingClientRect().right).toBeGreaterThan(
      element(screen.container, '.card').getBoundingClientRect().right,
    )
  })

  test('positions map independently and invalid positions use the default edge', async () => {
    const positions = {
      end: 'ribbon',
      start: 'ribbon ribbon-start',
      'end-bottom': 'ribbon ribbon-bottom',
      'start-bottom': 'ribbon ribbon-bottom ribbon-start',
      'top-end': 'ribbon ribbon-top',
      'top-start': 'ribbon ribbon-top ribbon-start',
    } as const
    const props: InstanceType<typeof TRibbon>['$props'] = {}
    const screen = await render(TRibbon, { props, slots: { default: () => 'New' } })
    const ribbon = element(screen.container, '.ribbon')
    for (const [position, classes] of Object.entries(positions)) {
      await screen.rerender({ position: position as RibbonPosition })
      expect(ribbon.className).toBe(classes)
      expectClassContract(ribbon)
    }
    for (const position of ['unknown', 'toString', '__proto__']) {
      await screen.rerender({ position: position as RibbonPosition })
      expect(ribbon.className).toBe('ribbon')
    }
    Object.defineProperty(Object.prototype, 'inheritedRibbonPosition', {
      value: 'ribbon-top ribbon-start',
      configurable: true,
    })
    try {
      await screen.rerender({ position: 'inheritedRibbonPosition' as RibbonPosition })
      expect(ribbon.className).toBe('ribbon')
    } finally {
      Reflect.deleteProperty(Object.prototype, 'inheritedRibbonPosition')
    }
    const top = await render({
      render: () =>
        h(TCard, null, () => [
          h(TRibbon, { position: 'top-end' }, () => 'New'),
          h(TCardBody, null, () => 'Storage'),
        ]),
    })
    expect(element(top.container, '.ribbon').getBoundingClientRect().top).toBeLessThan(
      element(top.container, '.card').getBoundingClientRect().top,
    )
  })

  test('solid colour pairs and bookmark are guarded against inherited keys', async () => {
    const props: InstanceType<typeof TRibbon>['$props'] = { color: 'green', bookmark: true }
    const screen = await render(TRibbon, { props, slots: { default: () => 'New' } })
    const ribbon = element(screen.container, '.ribbon')
    expect([...ribbon.classList].sort()).toEqual(['bg-green', 'ribbon', 'ribbon-bookmark', 'text-green-fg'])
    await screen.rerender({ bookmark: false })
    for (const color of tablerColors) {
      await screen.rerender({ color })
      expect(ribbon.className).toBe(`ribbon bg-${color} text-${color}-fg`)
      expectClassContract(ribbon)
    }
    for (const color of ['unknown', 'toString', '__proto__']) {
      await screen.rerender({ color: color as TablerColor })
      expect(ribbon.className).toBe('ribbon')
    }
    // Vue ignores inherited function values as classes; an inherited string pins the own-key guard.
    Object.defineProperty(Object.prototype, 'inheritedRibbonColor', {
      value: 'bg-red text-red-fg',
      configurable: true,
    })
    try {
      await screen.rerender({ color: 'inheritedRibbonColor' as TablerColor })
      expect(ribbon.className).toBe('ribbon')
    } finally {
      Reflect.deleteProperty(Object.prototype, 'inheritedRibbonColor')
    }
  })

  test('icon labels are hidden text and blank or non-string labels render no span', async () => {
    const props: InstanceType<typeof TRibbon>['$props'] = { label: 'Featured' }
    const screen = await render(TRibbon, { props, slots: { default: icon } })
    const ribbon = element(screen.container, 'div.ribbon')
    expect(element(ribbon, 'svg.icon[aria-hidden="true"]')).toBeTruthy()
    expect(element(ribbon, ':scope > span.visually-hidden').textContent).toBe('Featured')
    expect(ribbon.hasAttribute('role')).toBe(false)
    expect(ribbon.hasAttribute('aria-label')).toBe(false)
    await screen.rerender({ label: ' Featured ' })
    expect(element(ribbon, ':scope > span.visually-hidden').textContent).toBe('Featured')
    for (const label of ['', '  ', 5]) {
      await screen.rerender({ label: label as string })
      expect(ribbon.querySelector('span')).toBeNull()
    }
  })

  test('default ribbon passes axe with contrast and class contract', async () => {
    const screen = await render({
      render: () =>
        h('main', [
          h(TCard, null, () => [h(TRibbon, null, () => 'New'), h(TCardBody, null, () => 'Storage')]),
        ]),
    })
    expectClassContract(screen.container)
    await expectNoAxeViolations(screen.container)
  })

  test('coloured bookmark and labelled icon ribbons pass axe and class contract', async () => {
    const screen = await render({
      render: () =>
        h('main', [
          h(TCard, null, () => [
            h(TRibbon, { color: 'green', bookmark: true }, () => 'New'),
            h(TCardBody, null, () => 'Storage'),
          ]),
          h(TCard, null, () => [
            h(TRibbon, { label: 'Featured' }, { default: icon }),
            h(TCardBody, null, () => 'Monthly report'),
          ]),
        ]),
    })
    expectClassContract(screen.container)
    await expectNoAxeViolations(screen.container, { rules: { 'color-contrast': { enabled: false } } })
  })
})
