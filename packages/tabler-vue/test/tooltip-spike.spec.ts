import type { Side } from '@floating-ui/vue'
import { userEvent } from 'vitest/browser'
import { afterEach, beforeEach, describe, expect, test } from 'vitest'
import { cleanup, render } from 'vitest-browser-vue'
import { h, nextTick, ref } from 'vue'
import { TModal } from '../src/index'
import { tooltipSides } from '../src/tokens/tooltip'
import SpikeTooltip from './fixtures/SpikeTooltip.vue'
import { expectNoAxeViolations } from './support/axe'
import { expectClassContract } from './support/class-contract'

const sides: Side[] = ['top', 'bottom', 'left', 'right']

function element(selector: string): HTMLElement {
  const found = document.querySelector(selector)
  if (!(found instanceof HTMLElement)) throw new Error(`Missing element: ${selector}`)
  return found
}

function centre(box: DOMRect, axis: 'x' | 'y'): number {
  return axis === 'x' ? box.left + box.width / 2 : box.top + box.height / 2
}

function near(actual: number, expected: number) {
  expect(Math.abs(actual - expected)).toBeLessThanOrEqual(1)
}

function arrowSize() {
  const tooltip = element('.tooltip')
  const style = getComputedStyle(tooltip)
  const probe = document.createElement('div')
  probe.style.width = style.getPropertyValue('--tblr-tooltip-arrow-width')
  probe.style.height = style.getPropertyValue('--tblr-tooltip-arrow-height')
  tooltip.append(probe)
  const size = probe.getBoundingClientRect()
  probe.remove()
  return size
}

async function show(
  placement: Side = 'top',
  style = 'padding: 160px; display: flex; justify-content: center',
  text = 'Helpful information',
) {
  await render({
    setup: () => () => h('div', { style }, [h(SpikeTooltip, { open: true, placement, text })]),
  })
  await expect.poll(() => document.querySelector('.tooltip.show')).not.toBeNull()
}

function assertArrowSize(side: Side) {
  const expected = arrowSize()
  const actual = element('.tooltip-arrow').getBoundingClientRect()
  const vertical = side === 'top' || side === 'bottom'
  near(actual.width, vertical ? expected.width : expected.height)
  near(actual.height, vertical ? expected.height : expected.width)
}

describe.each(['light', 'dark'])('%s tooltip spike', (theme) => {
  beforeEach(() => {
    document.documentElement.setAttribute('data-bs-theme', theme)
  })
  afterEach(() => {
    cleanup()
    document.documentElement.removeAttribute('data-bs-theme')
  })

  test.each(sides)('places Tabler arrow on %s with semantics and class contract', async (side) => {
    await show(side)
    await expect
      .poll(() => {
        const tooltip = element('.tooltip')
        const trigger = element('button')
        const box = tooltip.getBoundingClientRect()
        const reference = trigger.getBoundingClientRect()
        const arrow = element('.tooltip-arrow')
        const tip = arrow.getBoundingClientRect()
        expect([...tooltip.classList].filter((name) => name.startsWith('bs-tooltip-'))).toEqual([
          tooltipSides[side],
        ])
        expect(tooltip.getAttribute('role')).toBe('tooltip')
        expect(tooltip.id).not.toBe('')
        expect(trigger.getAttribute('aria-describedby')).toBe(tooltip.id)
        expect(document.querySelector('[data-bs-popper], [data-popper-placement]')).toBeNull()
        if (side === 'top') {
          near(reference.top - box.bottom, 6)
          near(tip.top, box.bottom)
          expect(tip.bottom).toBeLessThanOrEqual(reference.top + 1)
        } else if (side === 'bottom') {
          near(box.top - reference.bottom, 6)
          near(tip.bottom, box.top)
          expect(tip.top).toBeGreaterThanOrEqual(reference.bottom - 1)
        } else if (side === 'left') {
          near(reference.left - box.right, 6)
          near(tip.left, box.right)
          expect(tip.right).toBeLessThanOrEqual(reference.left + 1)
        } else {
          near(box.left - reference.right, 6)
          near(tip.right, box.left)
          expect(tip.left).toBeGreaterThanOrEqual(reference.right - 1)
        }
        const axis = side === 'top' || side === 'bottom' ? 'x' : 'y'
        near(centre(tip, axis), centre(reference, axis))
        assertArrowSize(side)
        const border = {
          top: 'borderTopColor',
          bottom: 'borderBottomColor',
          left: 'borderLeftColor',
          right: 'borderRightColor',
        } as const
        expect(getComputedStyle(arrow, '::before')[border[side]]).toBe(
          getComputedStyle(element('.tooltip-inner')).backgroundColor,
        )
        expectClassContract(document.body)
        return true
      })
      .toBe(true)
  })

  test('flip across the axis re-measures the arrow after its dimensions swap', async () => {
    await show('top', 'position: fixed; top: 0; left: 50%')
    await expect
      .poll(() => {
        expect(element('.tooltip').classList.contains('bs-tooltip-end')).toBe(true)
        assertArrowSize('right')
        near(
          centre(element('.tooltip-arrow').getBoundingClientRect(), 'y'),
          centre(element('button').getBoundingClientRect(), 'y'),
        )
        return true
      })
      .toBe(true)
  })

  test('a side change after the enter keeps show and re-measures the arrow', async () => {
    const style = ref('padding: 160px; display: flex; justify-content: center')
    await render({
      setup: () => () =>
        h('div', { style: style.value }, [
          h(SpikeTooltip, { open: true, placement: 'top', text: 'Helpful information' }),
        ]),
    })
    await expect.poll(() => document.querySelector('.tooltip.show.bs-tooltip-top')).not.toBeNull()

    await expect
      .poll(() => getComputedStyle(element('.tooltip')).opacity)
      .toBe(getComputedStyle(element('.tooltip')).getPropertyValue('--tblr-tooltip-opacity').trim())

    style.value = 'position: fixed; top: 0; left: 50%'
    await nextTick()
    await expect
      .poll(() => {
        const tooltip = element('.tooltip')
        expect(tooltip.classList.contains('show')).toBe(true)
        expect([...tooltip.classList].filter((name) => name.startsWith('bs-tooltip-'))).toEqual([
          tooltipSides.right,
        ])
        expect(getComputedStyle(tooltip).opacity).toBe(
          getComputedStyle(tooltip).getPropertyValue('--tblr-tooltip-opacity').trim(),
        )
        assertArrowSize('right')
        near(
          centre(element('.tooltip-arrow').getBoundingClientRect(), 'y'),
          centre(element('button').getBoundingClientRect(), 'y'),
        )
        return true
      })
      .toBe(true)
  })

  test('shift keeps the arrow on the trigger', async () => {
    const style = document.createElement('style')
    style.textContent = 'html .tooltip { --tblr-tooltip-max-width: calc(100vw - 40px) }'
    document.head.append(style)
    try {
      await show(
        'top',
        'position: fixed; left: 4px; top: 50%',
        Array(3)
          .fill('Long helpful information that shifts the tooltip away from the viewport edge')
          .join(' '),
      )
      await expect
        .poll(() => {
          expect(element('.tooltip').classList.contains('bs-tooltip-top')).toBe(true)
          near(element('.tooltip').getBoundingClientRect().left, 8)
          near(
            centre(element('.tooltip-arrow').getBoundingClientRect(), 'x'),
            centre(element('button').getBoundingClientRect(), 'x'),
          )
          return true
        })
        .toBe(true)
    } finally {
      style.remove()
    }
  })

  test('flip leaves a side whose cross axis overflows, as Popper does', async () => {
    await show('top', 'position: fixed; left: 4px; top: 50%')
    await expect
      .poll(() => {
        const tooltip = element('.tooltip')
        const reference = element('button').getBoundingClientRect()
        expect([...tooltip.classList].filter((name) => name.startsWith('bs-tooltip-'))).toEqual([
          tooltipSides.right,
        ])
        near(tooltip.getBoundingClientRect().left - reference.right, 6)
        near(centre(element('.tooltip-arrow').getBoundingClientRect(), 'y'), centre(reference, 'y'))
        return true
      })
      .toBe(true)
  })

  test('hover, focus, Escape and the fade', async () => {
    await render(SpikeTooltip, { props: { text: 'Helpful information' } })
    const trigger = element('button')
    expect(document.querySelector('.tooltip')).toBeNull()
    expect(trigger.hasAttribute('aria-describedby')).toBe(false)
    await userEvent.hover(trigger)
    await expect.poll(() => document.querySelector('.tooltip.show')).not.toBeNull()
    expect(trigger.getAttribute('aria-describedby')).toBe(element('.tooltip').id)
    expect(document.getElementById(trigger.getAttribute('aria-describedby') ?? '')).toBe(element('.tooltip'))
    await userEvent.unhover(trigger)
    await nextTick()
    expect(element('.tooltip').classList.contains('show')).toBe(false)
    expect(trigger.hasAttribute('aria-describedby')).toBe(false)
    await expect.poll(() => document.querySelector('.tooltip'), { timeout: 1000 }).toBeNull()
    await userEvent.tab()
    await expect.poll(() => document.querySelector('.tooltip.show')).not.toBeNull()
    expect(trigger.getAttribute('aria-describedby')).toBe(element('.tooltip').id)
    expect(document.getElementById(trigger.getAttribute('aria-describedby') ?? '')).toBe(element('.tooltip'))
    expect(document.activeElement).toBe(trigger)
    await userEvent.keyboard('{Escape}')
    await expect.poll(() => document.querySelector('.tooltip'), { timeout: 1000 }).toBeNull()
    expect(trigger.hasAttribute('aria-describedby')).toBe(false)
    expect(document.activeElement).toBe(trigger)
  })

  test('inside a dialog portals into its layer and stacks above content', async () => {
    await render({
      setup: () => () =>
        h(TModal, { open: true, title: 'Settings' }, () =>
          h('div', { style: 'display: flex; justify-content: center' }, [
            h(SpikeTooltip, { open: true, text: 'Helpful information' }),
          ]),
        ),
    })
    await expect.poll(() => document.querySelector('.tooltip.show')).not.toBeNull()
    await expect
      .poll(() => {
        expect(element('.tooltip').closest('[role="dialog"]')).toBe(element('.modal-dialog[role="dialog"]'))
        const reference = element('button[aria-describedby]').getBoundingClientRect()
        near(reference.top - element('.tooltip').getBoundingClientRect().bottom, 6)
        near(centre(element('.tooltip-arrow').getBoundingClientRect(), 'x'), centre(reference, 'x'))
        const inner = element('.tooltip-inner')
        const box = inner.getBoundingClientRect()
        expect(box.width).toBeGreaterThan(0)
        expect(box.height).toBeGreaterThan(0)
        const hit = document.elementFromPoint(centre(box, 'x'), centre(box, 'y'))
        expect(hit === inner || (hit !== null && inner.contains(hit))).toBe(true)
        return true
      })
      .toBe(true)
  })

  test('open tooltip has no axe violations or incomplete contrast results', async () => {
    await show()
    await expect
      .poll(() => getComputedStyle(element('.tooltip')).opacity)
      .toBe(getComputedStyle(element('.tooltip')).getPropertyValue('--tblr-tooltip-opacity').trim())
    // Region is a best-practice page rule, not WCAG: the tooltip portals to body outside a provided layer;
    // landmarks are the page's responsibility, never the component's.
    await expectNoAxeViolations(
      document.body,
      { rules: { region: { enabled: false } } },
      { incomplete: true },
    )
  })
})
