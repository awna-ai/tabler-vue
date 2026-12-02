import { afterEach, beforeEach, describe, expect, test } from 'vitest'
import { cleanup, render } from 'vitest-browser-vue'
import { h } from 'vue'
import {
  TCard,
  TCardHeader,
  TCardBody,
  TCardFooter,
  TCardTitle,
  TCardActions,
  tablerColors,
  type TablerColor,
  type HeadingLevel,
  type CardLinkEffect,
  type CardStatusPosition,
  type CardStampSize,
} from '../src/index'
import { expectNoAxeViolations } from './support/axe'
import { expectClassContract } from './support/class-contract'
import { srgb } from './support/contrast'

function element(root: Element, selector: string): HTMLElement {
  const found = root.querySelector<HTMLElement>(selector)
  if (!found) throw new Error(`Missing ${selector}`)
  return found
}

const parts = () => [
  h(TCardHeader, null, () => [
    h(TCardTitle, { subtitle: 'Last 30 days' }, () => 'Storage'),
    h(TCardActions, null, () => h('a', { href: '/reports' }, 'Monthly report')),
  ]),
  h(TCardBody, null, () => 'Used storage'),
  h(TCardFooter, null, () => 'Updated today'),
]
const stamp = () => h('svg', { class: 'icon', viewBox: '0 0 24 24' }, [h('path', { d: 'M4 4h16v16H4z' })])

describe.each(['light', 'dark'])('%s card', (theme) => {
  beforeEach(() => {
    document.documentElement.setAttribute('data-bs-theme', theme)
  })
  afterEach(() => {
    cleanup()
    document.documentElement.removeAttribute('data-bs-theme')
  })

  test('parts compose direct children with a title subtitle and actions', async () => {
    const screen = await render(TCard, { slots: { default: parts } })
    const card = element(screen.container, 'div.card')
    expect([...card.children].map((child) => child.tagName + '.' + child.className)).toEqual([
      'DIV.card-header',
      'DIV.card-body',
      'DIV.card-footer',
    ])
    expect(element(card, ':scope > .card-header > h3.card-title').textContent).toBe('Storage Last 30 days')
    expect(element(card, '.card-title > span.card-subtitle').textContent).toBe('Last 30 days')
    expect(element(card, '.card-actions > a').textContent).toBe('Monthly report')
    expect(getComputedStyle(card).position).toBe('relative')
    expect(card.querySelector('.card-stamp')).toBeNull()
  })

  test('title heading falls back and only meaningful subtitles create a span', async () => {
    const props: InstanceType<typeof TCardTitle>['$props'] = { level: 5 }
    const screen = await render(TCardTitle, { props, slots: { default: () => 'Storage' } })
    expect(element(screen.container, 'h5.card-title').textContent).toBe('Storage')
    for (const level of [7, 'toString']) {
      await screen.rerender({ level: level as HeadingLevel })
      expect(element(screen.container, 'h3.card-title').textContent).toBe('Storage')
    }
    for (const subtitle of ['', '  ', 5]) {
      await screen.rerender({ subtitle: subtitle as string })
      expect(screen.container.querySelector('.card-subtitle')).toBeNull()
    }
    const slotted = await render(TCardTitle, {
      props: { subtitle: 'Unused' },
      slots: { default: () => 'Storage', subtitle: () => 'Monthly report' },
    })
    expect(element(slotted.container, '.card-subtitle').textContent).toBe('Monthly report')
    expect(element(slotted.container, '.card-title').textContent).toBe('Storage Monthly report')
    const slotOnly = await render(TCardTitle, { slots: { subtitle: () => 'Monthly report' } })
    expect(element(slotOnly.container, '.card-subtitle').textContent).toBe('Monthly report')
  })

  test('link effects apply only to anchors and active state and attributes reach the root', async () => {
    const props: InstanceType<typeof TCard>['$props'] & {
      href: string
      id: string
      'data-test': string
      'aria-label': string
    } = {
      as: 'a',
      href: '/reports',
      linkEffect: 'pop',
      id: 'report',
      'data-test': 'report',
      'aria-label': 'Monthly report',
    }
    const screen = await render(TCard, { props, slots: { default: () => 'Monthly report' } })
    expect(element(screen.container, 'a.card.card-link.card-link-pop[href="/reports"]')).toBeTruthy()
    await screen.rerender({ linkEffect: 'rotate' })
    expect(element(screen.container, 'a.card.card-link.card-link-rotate')).toBeTruthy()
    for (const linkEffect of ['unknown', 'toString']) {
      await screen.rerender({ linkEffect: linkEffect as CardLinkEffect })
      expect(element(screen.container, 'a').className).toBe('card card-link')
    }
    Object.defineProperty(Object.prototype, 'inheritedCardLinkEffect', {
      value: 'card-link-pop',
      configurable: true,
    })
    try {
      await screen.rerender({ linkEffect: 'inheritedCardLinkEffect' as CardLinkEffect })
      expect(element(screen.container, 'a').className).toBe('card card-link')
    } finally {
      Reflect.deleteProperty(Object.prototype, 'inheritedCardLinkEffect')
    }
    await screen.rerender({ as: 'button' as 'div', linkEffect: 'pop' })
    expect(element(screen.container, 'div.card').className).toBe('card')
    for (const linkEffect of ['pop', 'rotate'] as const) {
      await screen.rerender({ as: 'div', linkEffect, active: true })
      const card = element(screen.container, 'div.card.card-active')
      expect(card.className).toBe('card card-active')
      expect(card.id).toBe('report')
      expect(card.getAttribute('data-test')).toBe('report')
      expect(card.getAttribute('aria-label')).toBe('Monthly report')
      expect(card.hasAttribute('aria-current')).toBe(false)
      expect(card.hasAttribute('aria-pressed')).toBe(false)
      const probe = document.createElement('div')
      probe.style.color = 'var(--tblr-primary)'
      card.append(probe)
      expect(srgb(getComputedStyle(card).borderTopColor)).toEqual(srgb(getComputedStyle(probe).color))
      probe.remove()
    }
    await screen.rerender({ active: false })
    expect(element(screen.container, 'div.card').className).toBe('card')
  })

  test('status is a decorative first child with guarded colours and position fallback', async () => {
    const props: InstanceType<typeof TCard>['$props'] = { status: 'danger' }
    const screen = await render(TCard, {
      props,
      slots: { default: () => h(TCardBody, null, () => 'Needs attention') },
    })
    const card = element(screen.container, '.card')
    const bar = element(card, ':scope > div:first-child.card-status-top.bg-danger[aria-hidden="true"]')
    expect(getComputedStyle(bar).maskImage).not.toBe('none')
    const probe = document.createElement('div')
    probe.style.backgroundColor = 'var(--tblr-danger)'
    card.append(probe)
    expect(srgb(getComputedStyle(bar).backgroundColor)).toEqual(srgb(getComputedStyle(probe).backgroundColor))
    probe.remove()
    for (const statusPosition of ['start', 'bottom'] as const) {
      await screen.rerender({ statusPosition })
      expect(bar.className).toBe(`card-status-${statusPosition} bg-danger`)
    }
    for (const statusPosition of ['unknown', 'toString']) {
      await screen.rerender({ statusPosition: statusPosition as CardStatusPosition })
      expect(bar.className).toBe('card-status-top bg-danger')
    }
    for (const status of tablerColors) {
      await screen.rerender({ status })
      expect(bar.className).toBe(`card-status-top bg-${status}`)
      expectClassContract(card)
    }
    for (const status of ['unknown', 'toString', '__proto__']) {
      await screen.rerender({ status: status as TablerColor })
      expect(card.children).toHaveLength(1)
      expect(card.firstElementChild?.className).toBe('card-body')
    }
    Object.defineProperty(Object.prototype, 'inheritedCardStatus', {
      value: 'bg-danger',
      configurable: true,
    })
    try {
      await screen.rerender({ status: 'inheritedCardStatus' as TablerColor })
      expect(card.children).toHaveLength(1)
      expect(card.firstElementChild?.className).toBe('card-body')
    } finally {
      Reflect.deleteProperty(Object.prototype, 'inheritedCardStatus')
    }
  })

  test('stamp slot is decorative and its size and colour maps reject invalid keys', async () => {
    const props: InstanceType<typeof TCard>['$props'] = { stampColor: 'yellow', stampSize: 'lg' }
    const screen = await render(TCard, {
      props,
      slots: { stamp, default: () => h(TCardBody, null, () => 'Storage') },
    })
    const card = element(screen.container, '.card')
    const box = element(card, ':scope > div.card-stamp.card-stamp-lg[aria-hidden="true"]')
    expect(element(box, ':scope > div.card-stamp-icon.bg-yellow > svg.icon')).toBeTruthy()
    expect(getComputedStyle(box).position).toBe('absolute')
    for (const stampSize of ['md', 'unknown', 'toString']) {
      await screen.rerender({ stampSize: stampSize as CardStampSize, stampColor: 'toString' as TablerColor })
      expect(box.className).toBe('card-stamp')
      expect(element(box, '.card-stamp-icon').className).toBe('card-stamp-icon')
    }
    Object.defineProperty(Object.prototype, 'inheritedCardStampSize', {
      value: 'card-stamp-lg',
      configurable: true,
    })
    try {
      await screen.rerender({ stampSize: 'inheritedCardStampSize' as CardStampSize })
      expect(box.className).toBe('card-stamp')
    } finally {
      Reflect.deleteProperty(Object.prototype, 'inheritedCardStampSize')
    }
    Object.defineProperty(Object.prototype, 'inheritedCardStampColor', {
      value: 'bg-yellow',
      configurable: true,
    })
    try {
      await screen.rerender({ stampColor: 'inheritedCardStampColor' as TablerColor })
      expect(element(box, '.card-stamp-icon').className).toBe('card-stamp-icon')
    } finally {
      Reflect.deleteProperty(Object.prototype, 'inheritedCardStampColor')
    }
    for (const stampColor of tablerColors) {
      await screen.rerender({ stampColor })
      expect(element(box, '.card-stamp-icon').className).toBe(`card-stamp-icon bg-${stampColor}`)
      expectClassContract(card)
    }
  })

  test('default composition and link and active cards pass axe with contrast and class contract', async () => {
    const screen = await render({
      render: () =>
        h('main', [
          h(TCard, null, parts),
          h(TCard, { as: 'a', href: '/reports' }, () => h(TCardBody, null, () => 'Monthly report')),
          h(TCard, { active: true, 'aria-current': 'true' }, () => h(TCardBody, null, () => 'Archive')),
        ]),
    })
    expectClassContract(screen.container)
    await expectNoAxeViolations(screen.container)
  })

  test('status and stamp composition passes axe and class contract', async () => {
    const screen = await render({
      render: () =>
        h('main', [
          h(
            TCard,
            { status: 'danger', stampColor: 'yellow', stampSize: 'lg' },
            { stamp, default: () => h(TCardBody, null, () => 'Storage needs attention') },
          ),
        ]),
    })
    expectClassContract(screen.container)
    await expectNoAxeViolations(screen.container, { rules: { 'color-contrast': { enabled: false } } })
  })
})
