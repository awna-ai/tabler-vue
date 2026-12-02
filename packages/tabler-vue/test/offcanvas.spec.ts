import { userEvent } from 'vitest/browser'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { cleanup, render } from 'vitest-browser-vue'
import { h, nextTick, ref, type VNode } from 'vue'
import { TConfigProvider, TModal, TOffcanvas, type OffcanvasPlacement } from '../src/index'
import SpikeDropdown from './fixtures/SpikeDropdown.vue'
import { expectNoAxeViolations } from './support/axe'
import { expectClassContract } from './support/class-contract'

type Props = InstanceType<typeof TOffcanvas>['$props']
type Slots = {
  header?: () => VNode
  default?: (props: { close: () => void }) => VNode | VNode[]
  footer?: (props: { close: () => void }) => VNode
}
function element(selector: string): HTMLElement {
  const found = document.querySelector(selector)
  if (!(found instanceof HTMLElement)) throw new Error(`Missing element: ${selector}`)
  return found
}
function harness(props: Partial<Props> = {}, slots: Slots = {}) {
  const open = ref(false)
  const modal = ref(props.modal !== false)
  const outside = vi.fn()
  const closed = vi.fn()
  const update = vi.fn((value: boolean) => {
    open.value = value
  })
  const component = {
    setup: () => () =>
      h(TConfigProvider, { locale: { close: 'Schliessen' } }, () => [
        h(
          'button',
          {
            id: 'opener',
            onClick: () => {
              open.value = !open.value
            },
          },
          'Open settings',
        ),
        h('button', { id: 'outside', onClick: outside }, 'Page action'),
        // Docked tests click it beside an end panel. Inline after the buttons, a wide system font (Linux's DejaVu
        // Sans) pushes it under the panel, so it sits on its own line at the left edge.
        h('input', {
          id: 'outside-input',
          'aria-label': 'Page input',
          style: { display: 'block', width: '10rem' },
        }),
        h(
          TOffcanvas,
          {
            title: 'Settings',
            width: 120,
            ...props,
            modal: modal.value,
            open: open.value,
            'onUpdate:open': update,
            onClosed: closed,
          },
          {
            default: () => [
              h('button', { id: 'first' }, 'First action'),
              h('button', { id: 'last' }, 'Last action'),
            ],
            ...slots,
          },
        ),
      ]),
  }
  return { component, open, modal, outside, closed, update }
}
async function openDialog(props: Partial<Props> = {}, slots: Slots = {}) {
  const result = harness(props, slots)
  await render(result.component)
  await userEvent.click(element('#opener'))
  await expect.poll(() => document.querySelector('.offcanvas.show')).not.toBeNull()
  await expect.poll(() => getComputedStyle(element('.offcanvas')).transform).toBe('none')
  return result
}
async function expectClosed() {
  await expect.poll(() => document.querySelector('.offcanvas')).toBeNull()
  await expect.poll(() => document.querySelector('.offcanvas-backdrop')).toBeNull()
}

describe.each(['light', 'dark'])('offcanvas in %s theme', (theme) => {
  beforeEach(() => {
    document.documentElement.setAttribute('data-bs-theme', theme)
  })
  afterEach(() => {
    cleanup()
    document.documentElement.removeAttribute('data-bs-theme')
  })

  test.each<OffcanvasPlacement>(['start', 'end', 'top', 'bottom'])(
    'renders placement %s and modal backdrop',
    async (placement) => {
      await openDialog({ placement })
      expect(element('.offcanvas').classList.contains(`offcanvas-${placement}`)).toBe(true)
      element('.offcanvas-backdrop.fade.show')
    },
  )
  test('defaults to end, sizes finite positive widths and renders only a supplied footer', async () => {
    await openDialog({ width: 320 }, { footer: ({ close }) => h('button', { onClick: close }, 'Done') })
    const panel = element('.offcanvas.offcanvas-end.show')
    expect(panel.style.getPropertyValue('--tblr-offcanvas-width')).toBe('320px')
    expect(getComputedStyle(panel).width).toBe('320px')
    expect(element('.offcanvas-footer').textContent).toBe('Done')
    cleanup()
    await openDialog()
    expect(document.querySelector('.offcanvas-footer')).toBeNull()
  })
  test.each([-1, NaN, Infinity])('rejects invalid width %s', async (width) => {
    await openDialog({ width })
    expect(element('.offcanvas').style.getPropertyValue('--tblr-offcanvas-width')).toBe('')
  })
  test.each([true, false])('names the dialog and localizes close, modal=%s', async (modal) => {
    const screen = await openDialog({ modal })
    const panel = element('[role="dialog"]')
    expect(panel.getAttribute('aria-modal')).toBe(modal ? 'true' : null)
    expect(element('.btn-close').getAttribute('aria-label')).toBe('Schliessen')
    expect(element(`#${String(panel.getAttribute('aria-labelledby'))}`).textContent).toBe('Settings')
    expect(panel.hasAttribute('aria-describedby')).toBe(false)
    screen.open.value = false
    await expectClosed()
    cleanup()
    await openDialog({ modal }, { header: () => h('span', 'Display preferences') })
    const named = element('[role="dialog"]')
    expect(element(`#${String(named.getAttribute('aria-labelledby'))}`).textContent).toBe(
      'Display preferences',
    )
  })
  test('modal focuses, traps Tab in both directions and returns to its opener', async () => {
    await openDialog()
    const first = element('.btn-close')
    await expect.poll(() => document.activeElement).toBe(first)
    element('#last').focus()
    await userEvent.keyboard('{Tab}')
    expect(document.activeElement).toBe(first)
    await userEvent.keyboard('{Shift>}{Tab}{/Shift}')
    expect(document.activeElement).toBe(element('#last'))
    for (let i = 0; i < 5; i++) {
      await userEvent.keyboard('{Tab}')
      expect(element('.offcanvas').contains(document.activeElement)).toBe(true)
    }
    await userEvent.click(first)
    await expectClosed()
    await expect.poll(() => document.activeElement).toBe(element('#opener'))
  })
  test.each(['escape', 'backdrop'])('modal dismisses by %s', async (action) => {
    await openDialog()
    if (action === 'escape') await userEvent.keyboard('{Escape}')
    else await userEvent.click(element('.offcanvas-backdrop'))
    await expectClosed()
  })
  test('non-dismissible modal guards Escape and backdrop but slot close works', async () => {
    const result = await openDialog(
      { dismissible: false },
      { footer: ({ close }) => h('button', { id: 'finish', onClick: close }, 'Finish') },
    )
    expect(document.querySelector('.btn-close')).toBeNull()
    await userEvent.keyboard('{Escape}')
    await userEvent.click(element('.offcanvas-backdrop'))
    element('.offcanvas.show:not(.hiding)')
    expect(result.update).not.toHaveBeenCalled()
    await userEvent.click(element('#finish'))
    await expectClosed()
  })
  test.each([true, false])(
    'docked outside press leaves the page usable, dismissible=%s',
    async (dismissible) => {
      const result = await openDialog({ modal: false, dismissible })
      expect(document.querySelector('.offcanvas-backdrop')).toBeNull()
      expect(document.body.style.pointerEvents).not.toBe('none')
      await userEvent.click(element('#outside'))
      expect(result.outside).toHaveBeenCalledOnce()
      if (dismissible) await expectClosed()
      else {
        element('.offcanvas.show:not(.hiding)')
        expect(result.update).not.toHaveBeenCalled()
      }
    },
  )
  test('docked Tab leaves the panel without dismissal and Escape works from the page', async () => {
    const result = await openDialog({ modal: false })
    element('#last').focus()
    await userEvent.keyboard('{Tab}')
    expect(element('.offcanvas').contains(document.activeElement)).toBe(false)
    element('.offcanvas.show:not(.hiding)')
    expect(result.update).not.toHaveBeenCalled()
    element('#outside-input').focus()
    await new Promise((resolve) => setTimeout(resolve, 50))
    element('.offcanvas.show:not(.hiding)')
    expect(result.update).not.toHaveBeenCalled()
    await userEvent.keyboard('{Escape}')
    await expectClosed()
  })
  test('non-dismissible docked panel ignores Escape but allows slot close', async () => {
    const result = await openDialog(
      { modal: false, dismissible: false },
      { default: ({ close }) => h('button', { id: 'finish', onClick: close }, 'Finish') },
    )
    element('#outside').focus()
    await userEvent.keyboard('{Escape}')
    element('.offcanvas.show:not(.hiding)')
    expect(result.update).not.toHaveBeenCalled()
    await userEvent.click(element('#finish'))
    await expectClosed()
  })
  test('docked toggle opener closes without reopening', async () => {
    const result = await openDialog({ modal: false })
    await userEvent.click(element('#opener'))
    await expectClosed()
    expect(result.open.value).toBe(false)
    // The toggle closed it; an outside dismissal would have emitted update:open first.
    expect(result.update).not.toHaveBeenCalled()
  })
  test('docked close button returns focus to opener', async () => {
    await openDialog({ modal: false })
    await userEvent.click(element('.btn-close'))
    await expectClosed()
    await expect.poll(() => document.activeElement).toBe(element('#opener'))
  })
  test('docked outside input retains focus after dismissal', async () => {
    await openDialog({ modal: false })
    expect(element('#outside-input').getBoundingClientRect().right).toBeLessThanOrEqual(
      element('.offcanvas').getBoundingClientRect().left,
    )
    await userEvent.click(element('#outside-input'))
    await expectClosed()
    expect(document.activeElement).toBe(element('#outside-input'))
  })
  test.each([true, false])(
    'close keeps show and visible hiding panel through its slide, modal=%s',
    async (modal) => {
      const result = await openDialog({ modal })
      const panel = element('.offcanvas.show')
      panel.style.transition = 'transform 0.3s ease-in-out'
      const backdrop = document.querySelector<HTMLElement>('.offcanvas-backdrop')
      if (backdrop) backdrop.style.transition = 'opacity 0.1s'
      result.open.value = false
      await nextTick()
      expect(panel.classList.contains('hiding')).toBe(true)
      expect(panel.classList.contains('show')).toBe(true)
      expect(panel.isConnected).toBe(true)
      expect(getComputedStyle(panel).visibility).toBe('visible')
      expect(result.closed).not.toHaveBeenCalled()
      await expectClosed()
      expect(result.update).not.toHaveBeenCalled() // Parent initiated this close.
      expect(result.closed).toHaveBeenCalledOnce()
    },
  )
  test.each([true, false])('zero transitions close at once, modal=%s', async (modal) => {
    const result = await openDialog({ modal })
    const backdrop = document.querySelector<HTMLElement>('.offcanvas-backdrop')
    if (backdrop) backdrop.style.transition = 'none'
    element('.offcanvas').style.transition = 'none'
    await userEvent.click(element('.btn-close'))
    await nextTick()
    expect(document.querySelector('.offcanvas')).toBeNull()
    expect(result.update).toHaveBeenCalledWith(false)
    expect(result.closed).toHaveBeenCalledOnce()
  })
  test('opening adds show to a connected panel', async () => {
    const result = harness()
    await render(result.component)
    const observations: boolean[] = []
    const observer = new MutationObserver((records) => {
      for (const record of records) {
        if (record.target instanceof HTMLElement && record.target.matches('.offcanvas.show'))
          observations.push(record.target.isConnected)
      }
    })
    observer.observe(document.body, { subtree: true, attributes: true, attributeFilter: ['class'] })
    try {
      await userEvent.click(element('#opener'))
      await expect.poll(() => observations.includes(true)).toBe(true)
    } finally {
      observer.disconnect()
    }
  })
  test.each([true, false])(
    'modal above offcanvas owns Escape and leaves the panel open, modal=%s',
    async (modal) => {
      const inner = ref(false)
      const result = await openDialog(
        { modal },
        {
          default: () => [
            h(
              'button',
              {
                id: 'open-inner',
                onClick: () => {
                  inner.value = true
                },
              },
              'Open details',
            ),
            h(
              TModal,
              {
                title: 'Details',
                open: inner.value,
                'onUpdate:open': (value: boolean) => {
                  inner.value = value
                },
              },
              () => h('button', { id: 'inner-action' }, 'Detail action'),
            ),
          ],
        },
      )
      const panel = element('.offcanvas')
      await userEvent.click(element('#open-inner'))
      await expect.poll(() => document.querySelector('.modal.show')).not.toBeNull()
      expect(panel.inert).toBe(modal)
      expect(Number(getComputedStyle(element('.modal')).zIndex)).toBeGreaterThan(
        Number(getComputedStyle(panel).zIndex),
      )
      await userEvent.click(element('#inner-action'))
      element('.offcanvas.show:not(.hiding)')
      expect(result.update).not.toHaveBeenCalled()
      await userEvent.keyboard('{Escape}')
      await expect.poll(() => document.querySelector('.modal')).toBeNull()
      element('.offcanvas.show:not(.hiding)')
      expect(result.update).not.toHaveBeenCalled()
      await expect.poll(() => document.activeElement).toBe(element('#open-inner'))
      expect(panel.inert).toBe(false)
    },
  )
  test('modal offcanvas above a modal covers and out-stacks it', async () => {
    const outer = ref(false)
    const inner = ref(false)
    await render({
      setup: () => () => [
        h(
          'button',
          {
            id: 'opener',
            onClick: () => {
              outer.value = true
            },
          },
          'Open settings',
        ),
        h(
          TModal,
          {
            title: 'Settings',
            open: outer.value,
            'onUpdate:open': (v: boolean) => {
              outer.value = v
            },
          },
          () => [
            h(
              'button',
              {
                id: 'open-panel',
                onClick: () => {
                  inner.value = true
                },
              },
              'Open panel',
            ),
            h(TOffcanvas, {
              title: 'Tools',
              open: inner.value,
              'onUpdate:open': (v: boolean) => {
                inner.value = v
              },
            }),
          ],
        ),
      ],
    })
    await userEvent.click(element('#opener'))
    await userEvent.click(element('#open-panel'))
    await expect.poll(() => document.querySelector('.offcanvas.show')).not.toBeNull()
    expect(element('.modal').inert).toBe(true)
    expect(Number(getComputedStyle(element('.offcanvas-backdrop')).zIndex)).toBeGreaterThan(
      Number(getComputedStyle(element('.modal')).zIndex),
    )
    expect(Number(getComputedStyle(element('.offcanvas')).zIndex)).toBeGreaterThan(
      Number(getComputedStyle(element('.modal')).zIndex),
    )
  })
  test('nested dropdown portals into panel and selection keeps it open', async () => {
    const selected = vi.fn()
    const result = await openDialog(
      {},
      { default: () => h(SpikeDropdown, { items: ['Edit', 'Archive'], onSelect: selected }) },
    )
    await userEvent.click(element('.dropdown-toggle'))
    await expect.poll(() => document.querySelector('.dropdown-menu.show')).not.toBeNull()
    expect(element('.offcanvas').contains(element('.dropdown-menu'))).toBe(true)
    await userEvent.click(element('.dropdown-item'))
    expect(selected).toHaveBeenCalledWith('Edit')
    element('.offcanvas.show:not(.hiding)')
    expect(result.update).not.toHaveBeenCalled()
  })
  test.each([true, false])('mode changes apply at the next opening, initial modal=%s', async (modal) => {
    const inner = ref(false)
    const result = await openDialog(
      { modal },
      {
        default: () => [
          h(
            'button',
            {
              id: 'open-inner',
              onClick: () => {
                inner.value = true
              },
            },
            'Open details',
          ),
          h(TModal, { title: 'Details', open: inner.value }, () => h('button', 'Detail action')),
        ],
      },
    )
    result.modal.value = !modal
    await nextTick()
    expect(element('.offcanvas').getAttribute('aria-modal')).toBe(modal ? 'true' : null)
    expect(document.querySelector('.offcanvas-backdrop') !== null).toBe(modal)
    result.open.value = false
    await expectClosed()
    await userEvent.click(element('#opener'))
    await expect.poll(() => getComputedStyle(element('.offcanvas')).transform).toBe('none')
    expect(element('.offcanvas').getAttribute('aria-modal')).toBe(modal ? null : 'true')
    expect(document.querySelector('.offcanvas-backdrop') !== null).toBe(!modal)
    await userEvent.click(element('#open-inner'))
    await expect.poll(() => document.querySelector('.modal.show')).not.toBeNull()
    expect(element('.offcanvas').inert).toBe(!modal)
  })
  test('modal to docked reopen during the slide removes the old backdrop', async () => {
    const result = await openDialog()
    element('.offcanvas').style.transition = 'transform 0.3s ease-in-out'
    result.modal.value = false
    result.open.value = false
    await nextTick()
    element('.offcanvas.hiding')
    result.open.value = true
    await nextTick()
    await expect.poll(() => getComputedStyle(element('.offcanvas')).transform).toBe('none')
    expect(document.querySelector('.offcanvas-backdrop')).toBeNull()
    expect(result.closed.mock.calls.length).toBeLessThanOrEqual(1)
    result.open.value = false
    await expectClosed()
    expect(result.closed).toHaveBeenCalledOnce()
  })
  test.each([true, false])('reopen during the slide cancels closed, modal=%s', async (modal) => {
    const result = await openDialog({ modal })
    element('.offcanvas').style.transition = 'transform 0.3s ease-in-out'
    result.open.value = false
    await nextTick()
    element('.offcanvas.hiding')
    result.open.value = true
    await nextTick()
    await expect.poll(() => getComputedStyle(element('.offcanvas')).transform).toBe('none')
    expect(document.querySelectorAll('.offcanvas')).toHaveLength(1)
    element('.offcanvas.show:not(.hiding)')
    expect(result.update).not.toHaveBeenCalled()
    expect(result.closed).not.toHaveBeenCalled()
    result.open.value = false
    await expectClosed()
    expect(result.closed).toHaveBeenCalledOnce()
  })
  test.each([true, false])('unmount during the slide finishes closed, modal=%s', async (modal) => {
    const result = await openDialog({ modal })
    element('.offcanvas').style.transition = 'transform 0.3s ease-in-out'
    result.open.value = false
    await nextTick()
    element('.offcanvas.hiding')
    cleanup()
    expect(result.closed).toHaveBeenCalledOnce()
    expect(document.querySelector('.offcanvas')).toBeNull()
    expect(document.querySelector('.offcanvas-backdrop')).toBeNull()
  })
  test.each([true, false])('unmount while open returns focus without closed, modal=%s', async (modal) => {
    const mounted = ref(true)
    const open = ref(false)
    const closed = vi.fn()
    await render({
      setup: () => () => [
        h(
          'button',
          {
            id: 'opener',
            onClick: () => {
              open.value = true
            },
          },
          'Open settings',
        ),
        mounted.value
          ? h(TOffcanvas, { title: 'Settings', open: open.value, modal, width: 120, onClosed: closed })
          : null,
      ],
    })
    await userEvent.click(element('#opener'))
    await expect.poll(() => getComputedStyle(element('.offcanvas')).transform).toBe('none')
    mounted.value = false
    await nextTick()
    await expectClosed()
    await expect.poll(() => document.activeElement).toBe(element('#opener'))
    expect(closed).not.toHaveBeenCalled()
  })
  test('docked Tab passes through a trailing editor and leaves the panel', async () => {
    const result = await openDialog(
      { modal: false },
      {
        default: () => [
          h('button', { id: 'last' }, 'Last action'),
          h('div', { id: 'editor', contenteditable: 'true' }, 'Edit this'),
        ],
      },
    )
    element('#last').focus()
    await userEvent.keyboard('{Tab}')
    expect(document.activeElement).toBe(element('#editor'))
    await userEvent.keyboard('{Tab}')
    expect(element('.offcanvas').contains(document.activeElement)).toBe(false)
    element('.offcanvas.show:not(.hiding)')
    expect(result.update).not.toHaveBeenCalled()
  })
  test('docked Shift-Tab reaches a leading editor without wrapping', async () => {
    const result = await openDialog(
      { modal: false, dismissible: false },
      {
        default: () => [
          h('div', { id: 'editor', contenteditable: 'true' }, 'Edit this'),
          h('button', { id: 'first' }, 'First action'),
          h('button', { id: 'last' }, 'Last action'),
        ],
      },
    )
    element('#first').focus()
    await userEvent.keyboard('{Shift>}{Tab}{/Shift}')
    expect(document.activeElement).toBe(element('#editor'))
    element('.offcanvas.show:not(.hiding)')
    expect(result.update).not.toHaveBeenCalled()
  })
  test('docked edge consumer receives Tab before propagation stops', async () => {
    const keydown = vi.fn<(event: KeyboardEvent) => void>()
    const result = await openDialog(
      { modal: false },
      { default: () => h('button', { id: 'last', onKeydown: keydown }, 'Last action') },
    )
    element('#last').focus()
    await userEvent.keyboard('{Tab}')
    expect(keydown).toHaveBeenCalledOnce()
    expect(keydown.mock.calls[0]?.[0].key).toBe('Tab')
    expect(element('.offcanvas').contains(document.activeElement)).toBe(false)
    element('.offcanvas.show:not(.hiding)')
    expect(result.update).not.toHaveBeenCalled()
  })
  test.each(['{Tab}', '{Shift>}{Tab}{/Shift}'])(
    'docked panel with no tabbables lets %s leave',
    async (key) => {
      const result = await openDialog(
        { modal: false, dismissible: false },
        { default: () => h('p', 'Panel content') },
      )
      element('.offcanvas').focus()
      await userEvent.keyboard(key)
      expect(element('.offcanvas').contains(document.activeElement)).toBe(false)
      element('.offcanvas.show:not(.hiding)')
      expect(result.update).not.toHaveBeenCalled()
    },
  )
  test('docked Ctrl-click outside does not dismiss', async () => {
    const result = await openDialog({ modal: false })
    await userEvent.click(element('#outside'), { modifiers: ['Control'] })
    element('.offcanvas.show:not(.hiding)')
    expect(result.update).not.toHaveBeenCalled()
  })
  test('docked right-click outside does not dismiss', async () => {
    const result = await openDialog({ modal: false })
    await userEvent.click(element('#outside'), { button: 'right' })
    element('.offcanvas.show:not(.hiding)')
    expect(result.update).not.toHaveBeenCalled()
  })
  test.each([true, false])(
    'open panel with footer passes axe and class contract, modal=%s',
    async (modal) => {
      await openDialog({ modal }, { footer: ({ close }) => h('button', { onClick: close }, 'Done') })
      // Contrast comes from Tabler's unchanged palette; the ADR documents this per fixture.
      await expectNoAxeViolations(element('.offcanvas'), { rules: { 'color-contrast': { enabled: false } } })
      expectClassContract(document.body)
    },
  )
})
