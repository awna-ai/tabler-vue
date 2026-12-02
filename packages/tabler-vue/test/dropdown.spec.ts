import { userEvent } from 'vitest/browser'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { cleanup, render } from 'vitest-browser-vue'
import { defineComponent, h, ref } from 'vue'
import {
  TDropdown,
  TDropdownItem,
  TDropdownHeader,
  TDropdownDivider,
  TRowActions,
  TDropdownPanel,
  TModal,
  TOffcanvas,
  type DropdownAlign,
  type DropdownSide,
} from '../src/index'
import { expectNoAxeViolations } from './support/axe'
import { expectClassContract } from './support/class-contract'

function element(selector: string): HTMLElement {
  const node = document.querySelector(selector)
  if (!(node instanceof HTMLElement)) throw new Error(`Missing element: ${selector}`)
  return node
}
function referencedElement(content: HTMLElement, attribute: string): HTMLElement {
  const id = content.getAttribute(attribute)
  if (!id) throw new Error(`Missing ${attribute}`)
  return element(`[id="${id}"]`)
}
async function clickDisabledCentre(disabled: HTMLElement) {
  // The disabled item has pointer-events:none; click its screen coordinates on the hit-tested parent.
  const box = disabled.getBoundingClientRect()
  const x = box.x + box.width / 2
  const y = box.y + box.height / 2
  const hit = document.elementFromPoint(x, y)
  if (!(hit instanceof HTMLElement)) throw new Error('Missing hit target')
  const parentBox = hit.getBoundingClientRect()
  await userEvent.click(hit, { position: { x: x - parentBox.x, y: y - parentBox.y } })
}
const selected = vi.fn()
function items() {
  return [
    h(TDropdownHeader, null, () => 'Documents'),
    h(TDropdownItem, { id: 'first', tone: 'danger', active: true, onSelect: selected }, () => 'Archive'),
    h(
      TDropdownItem,
      { id: 'disabled', disabled: true, hint: 'Requires access', onSelect: selected },
      () => 'Publish',
    ),
    h(TDropdownDivider),
    h(TDropdownItem, { id: 'last', onSelect: selected }, () => 'Duplicate'),
  ]
}
function menu(props = {}) {
  return h(TDropdown, { label: 'Actions', ...props }, { default: items })
}
async function clickOpen(selector = '.dropdown-toggle', contentSelector = '.dropdown-menu.show') {
  const trigger = element(selector)
  await userEvent.click(trigger)
  await expect.poll(() => document.querySelector(contentSelector)).not.toBeNull()
  return trigger
}
async function closed() {
  await expect.poll(() => document.querySelector('[role="menu"]')).toBeNull()
}
async function focusOn(target: Element) {
  await expect.poll(() => document.activeElement).toBe(target)
}
function panel() {
  return h(
    TDropdownPanel,
    { label: 'Filters' },
    {
      default: () => [
        h('input', { id: 'field-first', 'aria-label': 'Title' }),
        h('input', { id: 'field-last', 'aria-label': 'Category' }),
      ],
    },
  )
}

describe.each(['light', 'dark'])('%s dropdown', (theme) => {
  beforeEach(() => {
    document.documentElement.setAttribute('data-bs-theme', theme)
    selected.mockClear()
  })
  afterEach(() => {
    cleanup()
    document.documentElement.removeAttribute('data-bs-theme')
  })

  test('1 classes and naming', async () => {
    await render({ render: () => menu({ class: 'text-reset' }) })
    const trigger = await clickOpen()
    expect(trigger.matches('.btn.dropdown-toggle.show.text-reset')).toBe(true)
    expect(trigger.getAttribute('aria-expanded')).toBe('true')
    const content = element('[role="menu"]')
    expect(content.matches('.dropdown-menu.show')).toBe(true)
    expect(referencedElement(content, 'aria-labelledby')).toBe(trigger)
    expect(element('#first').matches('.dropdown-item.text-danger.active[role="menuitem"]')).toBe(true)
    expect(element('.dropdown-header').textContent).toBe('Documents')
    expect(element('.dropdown-divider').getAttribute('role')).toBe('separator')
    expect(document.querySelector('[data-bs-popper]')).toBeNull()
  })

  test('2 keyboard skips disabled items, moves Home/End, selects once and restores focus', async () => {
    await render({ render: () => menu() })
    const trigger = element('.dropdown-toggle')
    trigger.focus()
    await userEvent.keyboard('{Enter}')
    await expect.poll(() => document.querySelector('[role="menu"]')).not.toBeNull()
    await focusOn(element('#first'))
    await userEvent.keyboard('{ArrowDown}')
    await focusOn(element('#last'))
    await userEvent.keyboard('{ArrowUp}')
    await focusOn(element('#first'))
    await userEvent.keyboard('{End}')
    await focusOn(element('#last'))
    await userEvent.keyboard('{Home}')
    await focusOn(element('#first'))
    await userEvent.keyboard('{Enter}')
    await closed()
    expect(selected).toHaveBeenCalledOnce()
    await focusOn(trigger)
    await userEvent.keyboard(' ')
    await expect.poll(() => document.querySelector('[role="menu"]')).not.toBeNull()
    await userEvent.keyboard('{Escape}')
    await closed()
    await focusOn(trigger)
  })

  test('3 disabled item stays listed with a visible accessible hint and cannot select', async () => {
    await render({ render: () => menu() })
    await clickOpen()
    const disabled = element('#disabled')
    expect(disabled.matches('.disabled[aria-disabled="true"]')).toBe(true)
    const hint = referencedElement(disabled, 'aria-describedby')
    expect(hint.textContent).toBe('Requires access')
    expect(disabled.hasAttribute('aria-labelledby')).toBe(false)
    expect(hint.getAttribute('aria-hidden')).toBe('true')
    expect(hint.classList.contains('text-wrap')).toBe(false)
    await expect.element(hint).toBeVisible()
    await clickDisabledCentre(disabled)
    expect(selected).not.toHaveBeenCalled()
    expect(document.querySelector('[role="menu"]')).not.toBeNull()
  })

  test.each([false, true])('4 Tab follows the trigger; trigger last=%s', async (last) => {
    await render({
      render: () => [
        h('button', { id: 'before' }, 'Before'),
        menu(),
        ...(last ? [] : [h('button', { id: 'after' }, 'After')]),
      ],
    })
    const trigger = await clickOpen()
    element('#first').focus()
    await userEvent.keyboard('{Tab}')
    await closed()
    await focusOn(last ? trigger : element('#after'))
    await userEvent.click(trigger)
    element('#last').focus()
    await userEvent.keyboard('{Shift>}{Tab}{/Shift}')
    await closed()
    await focusOn(trigger)
  })

  test('5 outside press closes without stealing focus', async () => {
    await render({ render: () => [menu(), h('button', { id: 'outside' }, 'Outside')] })
    await clickOpen()
    await userEvent.click(element('#outside'))
    await closed()
    await focusOn(element('#outside'))
  })

  test.each(['table', 'card', 'row-actions'])('6/10 escapes clipping in %s', async (kind) => {
    await render({
      render: () =>
        h(
          'div',
          {
            class: kind === 'card' ? 'card' : 'table-responsive',
            style: 'max-height: 120px; overflow: auto',
          },
          [
            h('table', null, [
              h('tbody', null, [
                h('tr', null, [h('td', { style: 'height: 80px' }, 'Record')]),
                h('tr', null, [
                  h('td', null, [
                    kind === 'row-actions'
                      ? h(TRowActions, { label: 'Record actions', items: [{ key: 'copy', label: 'Copy' }] })
                      : menu(),
                  ]),
                ]),
              ]),
            ]),
          ],
        ),
    })
    await clickOpen(kind === 'row-actions' ? '.btn-action' : '.dropdown-toggle')
    const content = element('[role="menu"]')
    expect(content.closest('.table-responsive, .card')).toBeNull()
    const item = element('[role="menuitem"]:last-child')
    await expect
      .poll(() => {
        const box = item.getBoundingClientRect()
        return item.contains(document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2))
      })
      .toBe(true)
  })

  test('7 keeps an 8px viewport gutter at the right edge', async () => {
    await render({
      render: () =>
        h(
          TDropdown,
          { label: 'Edge' },
          {
            trigger: () =>
              h('button', { id: 'edge', style: 'position: fixed; right: 0; top: 100px' }, 'Edge'),
            default: items,
          },
        ),
    })
    await clickOpen('#edge')
    await expect
      .poll(() => element('[role="menu"]').getBoundingClientRect().right)
      .toBeLessThanOrEqual(innerWidth - 7.5)
    expect(element('[role="menu"]').getBoundingClientRect().left).toBeGreaterThanOrEqual(8)
  })

  test.each([undefined, 'bottom', 'top', 'unknown'] as const)(
    'menu side %s positions relative to the trigger',
    async (side) => {
      await render({
        render: () =>
          h('div', { style: 'position: fixed; top: 350px; left: 300px' }, [
            menu(side === undefined ? {} : { side: side as DropdownSide }),
          ]),
      })
      const trigger = await clickOpen()
      await expect
        .poll(() => {
          const content = element('[role="menu"]').getBoundingClientRect()
          const button = trigger.getBoundingClientRect()
          return side === 'top' ? content.bottom <= button.top : content.top >= button.bottom
        })
        .toBe(true)
    },
  )

  test.each(['dropdown', 'row-actions'])('8/10 end alignment for %s', async (kind) => {
    await render({
      render: () =>
        h('div', { style: 'margin: 100px 300px' }, [
          kind === 'dropdown'
            ? menu({ align: 'end' })
            : h(TRowActions, { label: 'Actions', items: [{ key: 'copy', label: 'Copy' }] }),
        ]),
    })
    const trigger = await clickOpen(kind === 'dropdown' ? '.dropdown-toggle' : '.btn-action')
    await expect
      .poll(() =>
        Math.abs(
          element('[role="menu"]').getBoundingClientRect().right - trigger.getBoundingClientRect().right,
        ),
      )
      .toBeLessThanOrEqual(1)
  })

  test('9 renders inside a modal; Escape closes only the menu; Tab stays in the dialog', async () => {
    const open = ref(true)
    await render({
      render: () =>
        h(
          TModal,
          { title: 'Records', open: open.value, 'onUpdate:open': (value: boolean) => (open.value = value) },
          () => [menu(), h('button', { id: 'after' }, 'After')],
        ),
    })
    await expect.poll(() => document.querySelector('.modal.show')).not.toBeNull()
    const trigger = await clickOpen()
    expect(element('[role="dialog"]').contains(element('[role="menu"]'))).toBe(true)
    await userEvent.keyboard('{Escape}')
    await closed()
    expect(open.value).toBe(true)
    await focusOn(trigger)
    await userEvent.click(trigger)
    element('#first').focus()
    await userEvent.keyboard('{Tab}')
    await closed()
    await focusOn(element('#after'))
    expect(open.value).toBe(true)
  })

  test('10 row actions has a named icon trigger and emits only an enabled key', async () => {
    const select = vi.fn()
    await render({
      render: () =>
        h(TRowActions, {
          label: 'Record actions',
          onSelect: select,
          items: [
            { key: 'locked', label: 'Publish', disabled: true, hint: 'Requires access' },
            { key: 'copy', label: 'Copy', tone: 'danger' },
          ],
        }),
    })
    const trigger = await clickOpen('.btn-action')
    expect(trigger.matches('.btn.btn-action.show')).toBe(true)
    expect(trigger.getAttribute('aria-label')).toBe('Record actions')
    expect(trigger.querySelector('svg')?.getAttribute('aria-hidden')).toBe('true')
    const disabled = element('[aria-disabled="true"]')
    expect(disabled.classList.contains('disabled')).toBe(true)
    await expect.element(referencedElement(disabled, 'aria-describedby')).toBeVisible()
    await clickDisabledCentre(disabled)
    expect(select).not.toHaveBeenCalled()
    expect(document.querySelector('[role="menu"]')).not.toBeNull()
    await userEvent.click(element('[role="menuitem"]:last-child'))
    expect(select).toHaveBeenCalledExactlyOnceWith('copy')
    await closed()
  })

  test('11 panel focuses fields, lets internal Tab move, exits at the boundary and restores Escape focus', async () => {
    await render({ render: () => [panel(), h('button', { id: 'after' }, 'After')] })
    const trigger = await clickOpen()
    const content = element('[role="dialog"]')
    expect(content.matches('.dropdown-menu.dropdown-menu-card.show')).toBe(true)
    expect(referencedElement(content, 'aria-labelledby')).toBe(trigger)
    await focusOn(element('#field-first'))
    await userEvent.keyboard('{Tab}')
    await focusOn(element('#field-last'))
    expect(content.isConnected).toBe(true)
    const firstFieldFocus = vi.fn()
    element('#field-first').addEventListener('focus', firstFieldFocus)
    firstFieldFocus.mockClear()
    await userEvent.keyboard('{Tab}')
    await expect.poll(() => document.querySelector('[role="dialog"]')).toBeNull()
    await focusOn(element('#after'))
    expect(firstFieldFocus).not.toHaveBeenCalled()
    await userEvent.click(trigger)
    await focusOn(element('#field-first'))
    await userEvent.keyboard('{Shift>}{Tab}{/Shift}')
    await expect.poll(() => document.querySelector('[role="dialog"]')).toBeNull()
    await focusOn(trigger)
    await userEvent.click(trigger)
    await focusOn(element('#field-first'))
    await userEvent.keyboard('{Escape}')
    await expect.poll(() => document.querySelector('[role="dialog"]')).toBeNull()
    await focusOn(trigger)
    await userEvent.click(trigger)
    await userEvent.click(element('#after'))
    await expect.poll(() => document.querySelector('[role="dialog"]')).toBeNull()
    await focusOn(element('#after'))
  })

  test('panel allows default Escape focus restoration once per close', async () => {
    const closeAutoFocus = vi.fn()
    await render({
      render: () =>
        h(TDropdownPanel, { label: 'Filters', onCloseAutoFocus: closeAutoFocus }, () =>
          h('input', { id: 'only-field', 'aria-label': 'Name' }),
        ),
    })
    const trigger = await clickOpen()
    for (let count = 1; count <= 2; count++) {
      if (count === 2) await userEvent.click(trigger)
      await focusOn(element('#only-field'))
      await userEvent.keyboard('{Escape}')
      await expect.poll(() => document.querySelector('[role="dialog"]')).toBeNull()
      await focusOn(trigger)
      await new Promise<void>((resolve) =>
        requestAnimationFrame(() => {
          requestAnimationFrame(() => {
            resolve()
          })
        }),
      )
      expect(closeAutoFocus).toHaveBeenCalledTimes(count)
      expect(document.activeElement).toBe(trigger)
    }
  })

  test('panel close-auto-focus redirects Escape but is not emitted on Tab out', async () => {
    const closeAutoFocus = vi.fn((event: Event) => {
      event.preventDefault()
      element('#destination').focus()
    })
    await render({
      render: () => [
        h(TDropdownPanel, { label: 'Filters', onCloseAutoFocus: closeAutoFocus }, () =>
          h('input', { id: 'only-field', 'aria-label': 'Name' }),
        ),
        h('button', { id: 'destination' }, 'Destination'),
      ],
    })
    const trigger = await clickOpen()
    await focusOn(element('#only-field'))
    await userEvent.keyboard('{Escape}')
    await expect.poll(() => document.querySelector('[role="dialog"]')).toBeNull()
    await focusOn(element('#destination'))
    expect(closeAutoFocus).toHaveBeenCalledOnce()
    closeAutoFocus.mockClear()
    await userEvent.click(trigger)
    await focusOn(element('#only-field'))
    await userEvent.keyboard('{Tab}')
    await expect.poll(() => document.querySelector('[role="dialog"]')).toBeNull()
    await focusOn(element('#destination'))
    expect(closeAutoFocus).not.toHaveBeenCalled()
    await new Promise<void>((resolve) =>
      requestAnimationFrame(() => {
        resolve()
      }),
    )
    await new Promise<void>((resolve) =>
      requestAnimationFrame(() => {
        resolve()
      }),
    )
    expect(document.activeElement).toBe(element('#destination'))
    expect(closeAutoFocus).not.toHaveBeenCalled()
  })

  test('11 controlled panel exits on Tab without looping focus and updates the parent', async () => {
    const open = ref(false)
    const Parent = defineComponent({
      setup() {
        return () => [
          h(
            TDropdownPanel,
            {
              label: 'Filters',
              open: open.value,
              'onUpdate:open': (value: boolean) => (open.value = value),
            },
            {
              default: () => [
                h('input', { id: 'field-first', 'aria-label': 'Title' }),
                h('input', { id: 'field-last', 'aria-label': 'Category' }),
              ],
            },
          ),
          h('button', { id: 'after' }, 'After'),
        ]
      },
    })
    await render(Parent)
    await clickOpen()
    expect(open.value).toBe(true)
    element('#field-last').focus()
    const firstFieldFocus = vi.fn()
    element('#field-first').addEventListener('focus', firstFieldFocus)
    await userEvent.keyboard('{Tab}')
    await expect.poll(() => document.querySelector('[role="dialog"]')).toBeNull()
    await focusOn(element('#after'))
    expect(firstFieldFocus).not.toHaveBeenCalled()
    expect(open.value).toBe(false)
  })

  test('11 consumer field keydown receives the Tab that closes the panel', async () => {
    const keydown = vi.fn<(event: KeyboardEvent) => void>()
    await render({ render: () => [panel(), h('button', { id: 'after' }, 'After')] })
    await clickOpen()
    await focusOn(element('#field-first'))
    element('#field-last').addEventListener('keydown', keydown)
    await userEvent.keyboard('{Tab}')
    await focusOn(element('#field-last'))
    await userEvent.keyboard('{Tab}')
    await expect.poll(() => document.querySelector('[role="dialog"]')).toBeNull()
    await focusOn(element('#after'))
    expect(keydown).toHaveBeenCalledOnce()
    expect(keydown.mock.calls[0]?.[0].key).toBe('Tab')
  })

  test('11 nested menu selects and Tabs inside the panel without dismissing the panel', async () => {
    await render({
      render: () =>
        h(
          TDropdownPanel,
          { label: 'Filters' },
          {
            default: () => [
              h('input', { 'aria-label': 'Title' }),
              menu(),
              h('button', { id: 'after-nested' }, 'After nested menu'),
            ],
          },
        ),
    })
    await clickOpen()
    const panelContent = element('[role="dialog"]')
    const nestedTrigger = await clickOpen('[role="dialog"] .dropdown-toggle', '[role="menu"]')
    expect(panelContent.contains(element('[role="menu"]'))).toBe(true)
    await expect
      .poll(() => {
        const gap =
          element('[role="menu"]').getBoundingClientRect().top - nestedTrigger.getBoundingClientRect().bottom
        return gap >= 0 && gap <= 12
      })
      .toBe(true)
    await userEvent.click(element('#first'))
    expect(selected).toHaveBeenCalledOnce()
    await closed()
    expect(panelContent.isConnected).toBe(true)
    await clickOpen('[role="dialog"] .dropdown-toggle', '[role="menu"]')
    element('#last').focus()
    await userEvent.keyboard('{Tab}')
    await closed()
    await focusOn(element('#after-nested'))
    expect(panelContent.isConnected).toBe(true)
  })

  test.each(['dropdown', 'row-actions', 'panel-slot', 'panel-attr'])(
    'custom trigger id names content and Tab follows the trigger: %s',
    async (kind) => {
      await render({
        render: () => [
          kind === 'dropdown'
            ? menu({ id: 'custom-trigger' })
            : kind === 'row-actions'
              ? h(TRowActions, {
                  id: 'custom-trigger',
                  label: 'Actions',
                  items: [{ key: 'copy', label: 'Copy' }],
                })
              : h(
                  TDropdownPanel,
                  { label: 'Filters', ...(kind === 'panel-attr' ? { id: 'custom-trigger' } : {}) },
                  {
                    ...(kind === 'panel-slot'
                      ? { trigger: () => h('button', { id: 'custom-trigger' }, 'Filters') }
                      : {}),
                    default: () => h('input', { id: 'custom-field', 'aria-label': 'Title' }),
                  },
                ),
          h('button', { id: 'after' }, 'After'),
        ],
      })
      const trigger = await clickOpen('#custom-trigger')
      const content = element(kind.startsWith('panel') ? '[role="dialog"]' : '[role="menu"]')
      expect(trigger.tagName).toBe('BUTTON')
      expect(referencedElement(content, 'aria-labelledby')).toBe(trigger)
      element(
        kind.startsWith('panel') ? '#custom-field' : '[role="menuitem"]:not([aria-disabled="true"])',
      ).focus()
      await userEvent.keyboard('{Tab}')
      await expect.poll(() => content.isConnected).toBe(false)
      await focusOn(element('#after'))
    },
  )

  test.each(['menu', 'panel'])('vetoed Tab close does not redirect later Escape focus: %s', async (kind) => {
    const open = ref(false)
    let veto = true
    let prevented = false
    await render({
      render: () => [
        h(
          kind === 'menu' ? TDropdown : TDropdownPanel,
          {
            label: 'Actions',
            open: open.value,
            'onUpdate:open': (value: boolean) => {
              if (value || !veto) open.value = value
            },
          },
          {
            default: () =>
              kind === 'menu'
                ? h(TDropdownItem, { id: 'veto-field' }, () => 'Copy')
                : h('input', { id: 'veto-field', 'aria-label': 'Title' }),
          },
        ),
        h('button', { id: 'after' }, 'After'),
      ],
    })
    const trigger = await clickOpen()
    const content = element(kind === 'menu' ? '[role="menu"]' : '[role="dialog"]')
    content.addEventListener(
      'keydown',
      (event) => {
        if (event.key === 'Tab')
          setTimeout(() => {
            prevented = event.defaultPrevented
          }, 0)
      },
      true,
    )
    element('#veto-field').focus()
    await userEvent.keyboard('{Tab}')
    await expect.poll(() => prevented).toBe(true)
    expect(open.value).toBe(true)
    expect(content.isConnected).toBe(true)
    veto = false
    await userEvent.keyboard('{Escape}')
    await expect.poll(() => content.isConnected).toBe(false)
    await focusOn(trigger)
  })

  test('panel padding focus Shift-Tab closes to the trigger; Tab enters the first field', async () => {
    await render({ render: () => panel() })
    const trigger = await clickOpen()
    const content = element('[role="dialog"]')
    await userEvent.click(content, { position: { x: 2, y: 2 } })
    await focusOn(content)
    await userEvent.keyboard('{Tab}')
    await focusOn(element('#field-first'))
    expect(content.isConnected).toBe(true)
    await userEvent.click(content, { position: { x: 2, y: 2 } })
    await focusOn(content)
    await userEvent.keyboard('{Shift>}{Tab}{/Shift}')
    await expect.poll(() => content.isConnected).toBe(false)
    await focusOn(trigger)
  })

  test.each(['radio', 'editable'])('panel Tab exits its final %s control', async (kind) => {
    await render({
      render: () => [
        h(TDropdownPanel, { label: 'Filters' }, () => [
          h('input', { 'aria-label': 'Title' }),
          ...(kind === 'radio'
            ? [0, 1, 2].map((index) =>
                h('input', {
                  type: 'radio',
                  name: 'category',
                  checked: index === 0,
                  id: `radio-${String(index)}`,
                  'aria-label': `Category ${String(index)}`,
                }),
              )
            : [
                h('div', { id: 'editable', contenteditable: 'true', role: 'textbox', 'aria-label': 'Notes' }),
              ]),
        ]),
        h('button', { id: 'after' }, 'After'),
      ],
    })
    await clickOpen()
    const content = element('[role="dialog"]')
    element(kind === 'radio' ? '#radio-0' : '#editable').focus()
    await userEvent.keyboard('{Tab}')
    await expect.poll(() => content.isConnected).toBe(false)
    await focusOn(element('#after'))
  })

  test.each(['menu', 'panel'])('tall %s scrolls within the vertical viewport gutter', async (kind) => {
    await render({
      render: () =>
        h(
          kind === 'menu' ? TDropdown : TDropdownPanel,
          { label: 'Many controls' },
          {
            default: () =>
              Array.from({ length: 40 }, (_, index) =>
                kind === 'menu'
                  ? h(TDropdownItem, { key: index }, () => `Action ${String(index)}`)
                  : h('input', { key: index, class: 'form-control', 'aria-label': `Field ${String(index)}` }),
              ),
          },
        ),
    })
    await clickOpen()
    const content = element(kind === 'menu' ? '[role="menu"]' : '[role="dialog"]')
    await expect
      .poll(() => {
        const box = content.getBoundingClientRect()
        return (
          box.top >= 7.5 && box.bottom <= innerHeight - 7.5 && content.scrollHeight > content.clientHeight
        )
      })
      .toBe(true)
  })

  test('panel keeps the right-edge viewport gutter', async () => {
    await render({
      render: () =>
        h(
          TDropdownPanel,
          { label: 'Edge' },
          {
            trigger: () =>
              h('button', { id: 'edge', style: 'position: fixed; right: 0; top: 100px' }, 'Edge'),
            default: () => h('input', { 'aria-label': 'Title' }),
          },
        ),
    })
    await clickOpen('#edge')
    await expect
      .poll(() => element('[role="dialog"]').getBoundingClientRect().right)
      .toBeLessThanOrEqual(innerWidth - 7.5)
    expect(element('[role="dialog"]').getBoundingClientRect().left).toBeGreaterThanOrEqual(7.5)
  })

  test.each([false, true])('menu renders inside an open offcanvas; modal=%s', async (modal) => {
    await render({ render: () => h(TOffcanvas, { title: 'Records', open: true, modal }, () => menu()) })
    await expect.poll(() => document.querySelector('.offcanvas.show')).not.toBeNull()
    await clickOpen()
    expect(element('.offcanvas').contains(element('[role="menu"]'))).toBe(true)
  })

  test.each(['menu', 'panel'])('default slot close closes the %s', async (kind) => {
    await render({
      render: () =>
        h(
          kind === 'menu' ? TDropdown : TDropdownPanel,
          { label: 'Actions' },
          {
            default: ({ close }: { close: () => void }) =>
              h('button', { id: 'slot-close', onClick: close }, 'Done'),
          },
        ),
    })
    await clickOpen()
    const content = element(kind === 'menu' ? '[role="menu"]' : '[role="dialog"]')
    await userEvent.click(element('#slot-close'))
    await expect.poll(() => content.isConnected).toBe(false)
  })

  test.each(['menu', 'panel'])('unknown align falls back to start: %s', async (kind) => {
    const invalidAlign: DropdownAlign = 'unknown' as DropdownAlign
    for (const align of [invalidAlign, 'end'] as const) {
      await render({
        render: () =>
          h('div', { style: 'margin: 100px 16px' }, [
            h(
              kind === 'menu' ? TDropdown : TDropdownPanel,
              { label: 'Actions', align },
              {
                default: () =>
                  kind === 'menu'
                    ? h(TDropdownItem, null, () => 'Copy')
                    : h('input', { 'aria-label': 'Title' }),
              },
            ),
          ]),
      })
      const trigger = await clickOpen()
      const offset = () =>
        Math.abs(
          element('.dropdown-menu').getBoundingClientRect().left - trigger.getBoundingClientRect().left,
        )
      if (align === 'end') await expect.poll(offset).toBeGreaterThan(1)
      else await expect.poll(offset).toBeLessThanOrEqual(1)
      cleanup()
    }
  })

  test('item and row-action icon slots render', async () => {
    await render({
      render: () => [
        h(
          TRowActions,
          { label: 'Actions', items: [{ key: 'copy', label: 'Copy' }] },
          { icon: () => h('span', { id: 'row-icon', 'aria-hidden': 'true' }, '*') },
        ),
        h(TDropdown, { label: 'More' }, () =>
          h(TDropdownItem, null, {
            icon: () => h('span', { id: 'item-icon', 'aria-hidden': 'true' }, '*'),
            default: () => 'Copy',
          }),
        ),
      ],
    })
    expect(element('.btn-action #row-icon').textContent).toBe('*')
    await clickOpen()
    expect(element('[role="menuitem"] #item-icon').textContent).toBe('*')
  })

  test('select preventDefault keeps the menu open', async () => {
    await render({
      render: () =>
        h(TDropdown, { label: 'Actions' }, () =>
          h(
            TDropdownItem,
            {
              onSelect: (event: Event) => {
                event.preventDefault()
              },
            },
            () => 'Keep open',
          ),
        ),
    })
    await clickOpen()
    await userEvent.click(element('[role="menuitem"]'))
    expect(document.querySelector('[role="menu"]')).not.toBeNull()
  })

  test.each(['dropdown', 'row-actions', 'panel'])('12 axe and class contract: %s', async (kind) => {
    await render({
      render: () =>
        kind === 'dropdown'
          ? menu()
          : kind === 'panel'
            ? panel()
            : h(TRowActions, {
                label: 'Record actions',
                items: [{ key: 'copy', label: 'Copy' }],
              }),
    })
    await clickOpen(kind === 'row-actions' ? '.btn-action' : '.dropdown-toggle')
    const content = element('.dropdown-menu')
    expectClassContract(content)
    expectClassContract(element(kind === 'row-actions' ? '.btn-action' : '.dropdown-toggle'))
    // Upstream Tabler's palette is outside this behaviour sweep; theme work owns contrast.
    // Body-portalled menus have no landmark, as in the plain-dropdown spike sweep.
    await expectNoAxeViolations(kind === 'panel' ? content : document.body, {
      rules: {
        'color-contrast': { enabled: false },
        ...(kind === 'panel' ? {} : { region: { enabled: false } }),
      },
    })
  })
})
