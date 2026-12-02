import { afterEach, beforeEach, describe, expect, test } from 'vitest'
import { cleanup, render } from 'vitest-browser-vue'
import { h } from 'vue'
import {
  TTimeline,
  TTimelineItem,
  tablerColors,
  type TablerColor,
  type TimelineHeadingLevel,
} from '../src/index'
import { expectNoAxeViolations } from './support/axe'
import { expectClassContract } from './support/class-contract'

function element(root: Element, selector: string): HTMLElement {
  const found = root.querySelector<HTMLElement>(selector)
  if (!found) throw new Error(`Missing ${selector}`)
  return found
}

const children = () => [
  h(
    TTimelineItem,
    {
      title: 'Deploy started',
      time: '2 hrs ago',
      datetime: '2026-01-01T10:00',
      description: 'Preparing files.',
      color: 'blue',
    },
    { icon: () => h('span', '+') },
  ),
  h(TTimelineItem, { title: 'Deploy finished' }),
]

describe.each(['light', 'dark'])('%s timeline', (theme) => {
  beforeEach(() => {
    document.documentElement.setAttribute('data-bs-theme', theme)
  })
  afterEach(() => {
    cleanup()
    document.documentElement.removeAttribute('data-bs-theme')
  })

  test('bare timeline has no simple modifier or blank accessible label', async () => {
    const props: InstanceType<typeof TTimeline>['$props'] = {}
    const screen = await render(TTimeline, { props })
    const root = element(screen.container, 'ul.timeline')
    expect(root.classList.contains('timeline-simple')).toBe(false)
    for (const label of ['', '   ']) {
      await screen.rerender({ label })
      expect(root.hasAttribute('aria-label')).toBe(false)
    }
  })

  test('title and time slots alone create their containers', async () => {
    const title = await render(TTimelineItem, { slots: { title: () => 'Slot title' } })
    expect(element(title.container, 'h3.h4').textContent).toBe('Slot title')
    const time = await render(TTimelineItem, { slots: { time: () => 'Slot time' } })
    expect(element(time.container, 'div.text-secondary.float-end').textContent).toBe('Slot time')
  })

  test('events follow Tabler hierarchy and absent icons and time stay absent', async () => {
    const screen = await render(TTimeline, { props: { label: 'Activity' }, slots: { default: children } })
    const root = element(screen.container, 'ul.timeline[aria-label="Activity"]')
    expect(root.querySelectorAll(':scope > li.timeline-event')).toHaveLength(2)
    const first = element(root, ':scope > li:first-child')
    expect(element(first, 'div.timeline-event-icon.bg-blue-lt').getAttribute('aria-hidden')).toBe('true')
    const body = element(first, 'div.card.timeline-event-card > div.card-body')
    const time = element(body, 'div.text-secondary.float-end > time')
    expect(time.getAttribute('datetime')).toBe('2026-01-01T10:00')
    expect(time.textContent).toBe('2 hrs ago')
    expect(element(body, 'h3.h4').textContent).toBe('Deploy started')
    expect(element(body, 'p.text-secondary').textContent).toBe('Preparing files.')
    expect(root.children[1]?.querySelector('.timeline-event-icon')).toBeNull()
    expect(root.children[1]?.querySelector('time')).toBeNull()
    expect(root.children[1]?.querySelector('.float-end')).toBeNull()
  })

  test('heading fallback slots and simple timeline render correctly', async () => {
    const props: InstanceType<typeof TTimelineItem>['$props'] = {
      title: 'Unused title',
      time: 'Unused time',
      level: 5,
    }
    const screen = await render(TTimelineItem, {
      props,
      slots: { title: () => 'Deploy started', time: () => 'Now', default: () => h('p', 'Details') },
    })
    expect(element(screen.container, 'h5.h4').textContent).toBe('Deploy started')
    expect(element(screen.container, '.float-end').textContent).toBe('Now')
    expect(screen.container.querySelector('time')).toBeNull()
    expect(screen.container.textContent).toContain('Details')
    expect(screen.container.textContent).not.toContain('Unused')
    for (const level of [9, 'toString']) {
      await screen.rerender({ level: level as TimelineHeadingLevel })
      expect(element(screen.container, 'h3.h4').textContent).toBe('Deploy started')
    }
    await screen.rerender({ datetime: '2026-01-01' })
    expect(element(screen.container, 'time').textContent).toBe('Now')
    const simple = await render(TTimeline, { props: { simple: true }, slots: { default: children } })
    const root = element(simple.container, '.timeline.timeline-simple')
    expect(getComputedStyle(element(root, '.timeline-event-icon')).display).toBe('none')
  })

  test('every colour maps and invalid colours emit no extra class', async () => {
    const props: InstanceType<typeof TTimelineItem>['$props'] = { title: 'Deploy started' }
    const screen = await render(TTimelineItem, { props, slots: { icon: () => '+' } })
    const icon = element(screen.container, '.timeline-event-icon')
    for (const color of tablerColors) {
      await screen.rerender({ color })
      expect(icon.className).toBe(`timeline-event-icon bg-${color}-lt`)
      expectClassContract(screen.container)
    }
    for (const color of ['unknown', 'toString', '__proto__']) {
      await screen.rerender({ color: color as TablerColor })
      expect(icon.className).toBe('timeline-event-icon')
    }
    // Inherited function values normalize to no class in Vue; an inherited string pins the guard.
    Object.defineProperty(Object.prototype, 'inheritedTimelineColor', {
      value: 'bg-red-lt',
      configurable: true,
    })
    try {
      await screen.rerender({ color: 'inheritedTimelineColor' as TablerColor })
      expect(icon.className).toBe('timeline-event-icon')
    } finally {
      Reflect.deleteProperty(Object.prototype, 'inheritedTimelineColor')
    }
  })

  test('default timeline passes axe with contrast and the class contract', async () => {
    const screen = await render({
      render: () =>
        h('main', [
          h(TTimeline, null, () => [
            h(
              TTimelineItem,
              { title: 'Deploy started', time: 'Now', description: 'Preparing files.' },
              { icon: () => '+' },
            ),
            h(TTimelineItem, { title: 'Deploy finished' }),
          ]),
        ]),
    })
    expectClassContract(screen.container)
    await expectNoAxeViolations(screen.container)
  })
})
