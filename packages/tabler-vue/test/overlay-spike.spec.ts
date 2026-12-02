import type {} from '@vitest/browser-playwright'
import { cdp, userEvent } from 'vitest/browser'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { cleanup, render } from 'vitest-browser-vue'
import { h, nextTick, ref } from 'vue'
import { TModal } from '../src/index'
import SpikeDropdown from './fixtures/SpikeDropdown.vue'
import { expectNoAxeViolations } from './support/axe'
import { expectClassContract } from './support/class-contract'

const items = ['Edit', 'Duplicate', 'Archive', 'Download', 'Share', 'Delete']

function element(selector: string): HTMLElement {
  const found = document.querySelector(selector)
  if (!(found instanceof HTMLElement)) throw new Error(`Missing element: ${selector}`)
  return found
}

function harness(dropdown = false, initiallyOpen = false) {
  const open = ref(initiallyOpen)
  const update = vi.fn((value: boolean) => {
    open.value = value
  })
  const component = {
    setup: () => () =>
      h('div', [
        h(
          'button',
          {
            type: 'button',
            onClick: () => {
              open.value = true
            },
          },
          'Open settings',
        ),
        h(TModal, { open: open.value, title: 'Settings', 'onUpdate:open': update }, () =>
          dropdown
            ? h(SpikeDropdown, { items })
            : [
                h('button', { type: 'button' }, 'First action'),
                h('button', { type: 'button' }, 'Last action'),
              ],
        ),
      ]),
  }
  return { component, update }
}

async function openDialog(dropdown = false) {
  const result = harness(dropdown)
  await render(result.component)
  const opener = element('button')
  await userEvent.click(opener)
  await expect.poll(() => document.querySelector('.modal.show')).not.toBeNull()
  return { ...result, opener }
}

function assertHit(item: HTMLElement) {
  const box = item.getBoundingClientRect()
  expect(box.width).toBeGreaterThan(0)
  expect(box.height).toBeGreaterThan(0)
  expect(box.left).toBeGreaterThanOrEqual(0)
  expect(box.top).toBeGreaterThanOrEqual(0)
  expect(box.right).toBeLessThanOrEqual(innerWidth)
  expect(box.bottom).toBeLessThanOrEqual(innerHeight)
  const hit = document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2)
  expect(hit === item || (hit !== null && item.contains(hit))).toBe(true)
}

describe.each(['light', 'dark'])('%s overlay spike', (theme) => {
  beforeEach(() => {
    document.documentElement.setAttribute('data-bs-theme', theme)
  })
  afterEach(() => {
    cleanup()
    vi.useRealTimers()
    document.documentElement.removeAttribute('data-bs-theme')
  })

  test('plain dropdown supports selection, keyboard navigation, Escape and state classes', async () => {
    const select = vi.fn()
    await render(SpikeDropdown, { props: { items, onSelect: select } })
    const trigger = element('button')
    await userEvent.click(trigger)
    expect(document.querySelectorAll('.dropdown-menu.show')).toHaveLength(1)
    expect(trigger.getAttribute('aria-expanded')).toBe('true')
    expect(trigger.classList.contains('show')).toBe(true)
    expect(document.querySelector('[data-bs-popper]')).toBeNull()
    await userEvent.keyboard('{ArrowDown}')
    await expect.poll(() => document.activeElement?.textContent).toBe('Edit')
    await userEvent.keyboard('{ArrowDown}')
    expect(document.activeElement?.textContent).toBe('Duplicate')
    await userEvent.keyboard('{Enter}')
    expect(select).toHaveBeenCalledWith('Duplicate')
    await expect.poll(() => document.querySelector('.dropdown-menu')).toBeNull()
    expect(trigger.classList.contains('show')).toBe(false)
    await userEvent.click(trigger)
    await userEvent.keyboard('{Escape}')
    await expect.poll(() => document.querySelector('.dropdown-menu')).toBeNull()
    await expect.poll(() => document.activeElement).toBe(trigger)
  })

  test('dropdown escapes a table overflow container and its last item is visible', async () => {
    const table = {
      setup: () => () =>
        h('div', { class: 'table-responsive', style: 'height: 120px; overflow: auto' }, [
          h('table', { class: 'table' }, [
            h('tbody', [h('tr', [h('td', 'First row')]), h('tr', [h('td', [h(SpikeDropdown, { items })])])]),
          ]),
        ]),
    }
    await render(table)
    await userEvent.click(element('button'))
    const menu = element('.dropdown-menu.show')
    expect(menu.closest('.table-responsive')).toBeNull()
    expect(menu.querySelectorAll('.dropdown-item')).toHaveLength(items.length)
    await expect.poll(() => menu.getBoundingClientRect().width).toBeGreaterThan(0)
    await expect
      .poll(() => {
        for (const item of menu.querySelectorAll<HTMLElement>('.dropdown-item')) assertHit(item)
        return true
      })
      .toBe(true)
    expectClassContract(document.body)
  })

  test('plain dropdown leaves the page interactive and dismisses on an outside click', async () => {
    await render({
      setup: () => () =>
        h('div', [
          h(SpikeDropdown, { items }),
          h('button', { id: 'outside-action', type: 'button' }, 'Outside action'),
        ]),
    })
    const trigger = element('.dropdown-toggle')
    await userEvent.click(trigger)
    element('.dropdown-menu.show')
    expect(trigger.closest('[aria-hidden="true"]')).toBeNull()
    expect(document.querySelector('[aria-hidden="true"]')).toBeNull()
    expect(document.body.style.pointerEvents).not.toBe('none')
    await userEvent.click(element('#outside-action'))
    await expect.poll(() => document.querySelector('.dropdown-menu')).toBeNull()
  })

  test('dropdown inside a dialog portals into its modal, stacks above the content and audits the open menu', async () => {
    await openDialog(true)
    const trigger = element('.dropdown-toggle')
    await userEvent.click(trigger)
    const menu = element('.dropdown-menu.show')
    expect(menu.closest('.modal')).toBe(element('.modal'))
    expect(menu.closest('[role="dialog"]')).toBe(element('[role="dialog"]'))
    expect(menu.querySelectorAll('.dropdown-item')).toHaveLength(items.length)
    await expect
      .poll(() => {
        for (const item of menu.querySelectorAll<HTMLElement>('.dropdown-item')) assertHit(item)
        return true
      })
      .toBe(true)
    expectClassContract(document.body)
    // Contrast comes from Tabler's unchanged palette; the ADR documents this per fixture.
    await expectNoAxeViolations(document.body, { rules: { 'color-contrast': { enabled: false } } })
    await userEvent.keyboard('{ArrowDown}')
    await expect.poll(() => document.activeElement?.textContent).toBe('Edit')
    await userEvent.keyboard('{Escape}')
    await expect.poll(() => document.querySelector('.dropdown-menu')).toBeNull()
    element('.modal.show')
    await expect.poll(() => document.activeElement).toBe(trigger)
  })

  test('dialog has Tabler open classes, an accessible name and focus inside its content', async () => {
    await openDialog()
    element('.modal.modal-blur.fade.show.d-block')
    element('.modal-backdrop.fade.show')
    const content = element('.modal-dialog')
    expect(content.getAttribute('role')).toBe('dialog')
    expect(content.getAttribute('aria-modal')).toBe('true')
    expect(document.getElementById(content.getAttribute('aria-labelledby') ?? '')?.textContent).toBe(
      'Settings',
    )
    await expect.poll(() => content.contains(document.activeElement)).toBe(true)
    expectClassContract(document.body)
  })

  test('close retains the fading modal, emits false, removes it and restores focus', async () => {
    const { update, opener } = await openDialog()
    const modal = element('.modal')
    const backdrop = element('.modal-backdrop')
    await expect.poll(() => modal.getAnimations({ subtree: true }).length).toBe(0)
    // The fade's removal runs on a timer; on fake time a loaded machine can't end it before the checks below.
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
    element('.btn-close').click()
    await nextTick()
    expect(modal.isConnected).toBe(true)
    expect(modal.classList.contains('show')).toBe(false)
    expect(modal.inert).toBe(true)
    await new Promise<void>((resolve) => {
      requestAnimationFrame(() => {
        resolve()
      })
    })
    expect(modal.getAnimations().length + element('.modal-dialog').getAnimations().length).toBeGreaterThan(0)
    vi.advanceTimersByTime(100)
    expect(modal.isConnected).toBe(true)
    expect(backdrop.classList.contains('show')).toBe(true)
    expect(update).toHaveBeenCalledWith(false)
    // Ends the modal's fade, then the backdrop's, which starts only once the modal is gone.
    await vi.runAllTimersAsync()
    vi.useRealTimers()
    await expect.poll(() => modal.isConnected, { timeout: 1000 }).toBe(false)
    await expect.poll(() => backdrop.isConnected, { timeout: 1000 }).toBe(false)
    await expect.poll(() => document.activeElement).toBe(opener)
  })

  test('reduced motion removes the modal after one tick without a timer', async () => {
    const session = cdp()
    await session.send('Emulation.setEmulatedMedia', {
      features: [{ name: 'prefers-reduced-motion', value: 'reduce' }],
    })
    try {
      await openDialog()
      element('.btn-close').click()
      await nextTick()
      expect(document.querySelector('.modal')).toBeNull()
      expect(document.querySelector('.modal-backdrop')).toBeNull()
    } finally {
      await session.send('Emulation.setEmulatedMedia', { features: [] })
    }
  })

  test.each(['Escape', 'outside'])('dialog dismisses with %s', async (method) => {
    const { update } = await openDialog()
    if (method === 'Escape') await userEvent.keyboard('{Escape}')
    else {
      const modal = element('.modal')
      await userEvent.click(modal, { position: { x: 5, y: modal.getBoundingClientRect().height / 2 } })
    }
    await expect.poll(() => update.mock.calls.some(([value]) => !value)).toBe(true)
    await expect.poll(() => document.querySelector('.modal'), { timeout: 1000 }).toBeNull()
  })

  test('unmount during a leave removes the modal and backdrop', async () => {
    await openDialog()
    const modal = element('.modal')
    await expect.poll(() => modal.getAnimations({ subtree: true }).length).toBe(0)
    element('.btn-close').click()
    await nextTick()
    expect(modal.isConnected).toBe(true)
    cleanup()
    expect(document.querySelector('.modal')).toBeNull()
    expect(document.querySelector('.modal-backdrop')).toBeNull()
  })

  test('initially open dialog and backdrop appear with show classes', async () => {
    await render(harness(false, true).component)
    await expect.poll(() => document.querySelector('.modal.show')).not.toBeNull()
    await expect.poll(() => document.querySelector('.modal-backdrop.show')).not.toBeNull()
  })

  test('Tab wraps from the last dialog button to the first', async () => {
    await openDialog()
    const buttons = element('.modal-dialog').querySelectorAll('button')
    const first = buttons[0]
    const last = buttons[buttons.length - 1]
    if (!first || !last) throw new Error('Expected dialog buttons')
    last.focus()
    await userEvent.keyboard('{Tab}')
    await expect.poll(() => document.activeElement).toBe(first)
  })

  test('open dialog hides siblings and locks scrolling, then restores both on close', async () => {
    const overflow = getComputedStyle(document.body).overflow
    const { opener } = await openDialog()
    await expect.poll(() => opener.closest('[aria-hidden="true"]')).not.toBeNull()
    await expect.poll(() => getComputedStyle(document.body).overflow).toBe('hidden')
    element('.btn-close').click()
    await expect.poll(() => opener.closest('[aria-hidden="true"]')).toBeNull()
    await expect.poll(() => getComputedStyle(document.body).overflow).toBe(overflow)
  })

  test('dialog alone has no axe violations and contracts every emitted class', async () => {
    await openDialog()
    expectClassContract(document.body)
    // Contrast comes from Tabler's unchanged palette; the ADR documents this per fixture.
    await expectNoAxeViolations(document.body, { rules: { 'color-contrast': { enabled: false } } })
  })

  test('plain dropdown has no axe violations and contracts every emitted class', async () => {
    await render(SpikeDropdown, { props: { items } })
    expectClassContract(document.body)
    await userEvent.click(element('button'))
    expectClassContract(document.body)
    // Contrast comes from Tabler's unchanged palette; the ADR documents this per fixture.
    // Region is a best-practice page rule, not WCAG: Reka portals the menu to body by default;
    // landmarks are the page's responsibility, never the component's.
    await expectNoAxeViolations(document.body, {
      rules: { 'color-contrast': { enabled: false }, region: { enabled: false } },
    })
  })
})
