import { userEvent } from 'vitest/browser'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { cleanup, render } from 'vitest-browser-vue'
import { h, nextTick, onMounted, ref, type VNode } from 'vue'
import { TConfigProvider, TModal } from '../src/index'
import type { ModalSize, TablerColor } from '../src/index'
import ModalSiblings from './fixtures/ModalSiblings.vue'
import SpikeDropdown from './fixtures/SpikeDropdown.vue'
import { expectNoAxeViolations } from './support/axe'
import { expectClassContract } from './support/class-contract'

type Props = InstanceType<typeof TModal>['$props']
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
function modalFor(selector: string): HTMLElement {
  const modal = element(selector).closest('.modal')
  if (!(modal instanceof HTMLElement)) throw new Error(`Missing modal for: ${selector}`)
  return modal
}
function harness(props: Partial<Props> = {}, slots: Slots = {}) {
  const open = ref(false)
  const showOpener = ref(true)
  const update = vi.fn((value: boolean) => {
    open.value = value
  })
  const component = {
    setup: () => () =>
      h(TConfigProvider, { locale: { close: 'Schliessen' } }, () => [
        showOpener.value
          ? h(
              'button',
              {
                id: 'opener',
                onClick: () => {
                  open.value = true
                },
              },
              'Open settings',
            )
          : null,
        h(
          TModal,
          { title: 'Settings', ...props, open: open.value, 'onUpdate:open': update },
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
  return { component, open, showOpener, update }
}
async function openDialog(props: Partial<Props> = {}, slots: Slots = {}) {
  const result = harness(props, slots)
  await render(result.component)
  const opener = element('#opener')
  await userEvent.click(opener)
  await expect.poll(() => document.querySelector('.modal.show')).not.toBeNull()
  return { ...result, opener }
}
function nestedFixture(dismissible = true) {
  const innerOpen = ref(false)
  const showInnerOpener = ref(true)
  const innerUpdate = vi.fn((value: boolean) => (innerOpen.value = value))
  const outer = harness(
    {},
    {
      default: () => [
        ...(showInnerOpener.value
          ? [h('button', { id: 'open-inner', onClick: () => (innerOpen.value = true) }, 'Open inner')]
          : []),
        h('div', { style: 'height: 200vh' }, 'Tall outer body'),
        h(
          TModal,
          {
            title: 'Inner',
            open: innerOpen.value,
            dismissible,
            'onUpdate:open': innerUpdate,
          },
          {
            default: ({ close }: { close: () => void }) => [
              h('button', { id: 'inner-first' }, 'First inner action'),
              h('button', { id: 'inner-close', onClick: close }, 'Close inner'),
              h('button', { id: 'inner-last' }, 'Last inner action'),
            ],
          },
        ),
      ],
    },
  )
  return { ...outer, innerOpen, showInnerOpener, innerUpdate }
}
async function openNested(dismissible = true) {
  const fixture = nestedFixture(dismissible)
  await render(fixture.component)
  await userEvent.click(element('#opener'))
  await expect.poll(() => document.querySelector('.modal.show')).not.toBeNull()
  const outer = element('.modal')
  const outerBackdrop = element('.modal-backdrop')
  await userEvent.click(element('#open-inner'))
  await expect.poll(() => document.querySelectorAll('.modal.show').length).toBe(2)
  const inner = modalFor('#inner-first')
  const innerBackdrop = [...document.querySelectorAll<HTMLElement>('.modal-backdrop')].find(
    (node) => node !== outerBackdrop,
  )
  if (!innerBackdrop) throw new Error('Missing inner backdrop')
  await expect
    .poll(() => inner.querySelector('.btn-close, #inner-first') === document.activeElement)
    .toBe(true)
  return { ...fixture, outer, inner, outerBackdrop, innerBackdrop }
}
function siblingFixture() {
  const open = ref(false)
  const innerOpen = ref(false)
  const nextOpen = ref(false)
  const showInner = ref(true)
  const component = {
    setup: () => () => [
      h('button', { id: 'opener', onClick: () => (open.value = true) }, 'Open outer'),
      h(
        TModal,
        { title: 'Outer', open: open.value, 'onUpdate:open': (value: boolean) => (open.value = value) },
        () => [h('button', { id: 'open-inner', onClick: () => (innerOpen.value = true) }, 'Open sibling')],
      ),
      showInner.value
        ? h(
            TModal,
            {
              title: 'Inner',
              open: innerOpen.value,
              'onUpdate:open': (value: boolean) => (innerOpen.value = value),
            },
            () => [
              h('button', { id: 'inner-first' }, 'First sibling action'),
              h(
                'button',
                {
                  id: 'open-next',
                  onClick: () => {
                    innerOpen.value = false
                    nextOpen.value = true
                  },
                },
                'Replace sibling',
              ),
            ],
          )
        : null,
      h(
        TModal,
        {
          title: 'Next',
          open: nextOpen.value,
          initialFocus: '#c-second',
          'onUpdate:open': (value: boolean) => (nextOpen.value = value),
        },
        () => [
          h('button', { id: 'c-first' }, 'First next action'),
          h('button', { id: 'c-second' }, 'Second next action'),
        ],
      ),
    ],
  }
  return { component, open, innerOpen, nextOpen, showInner }
}
function compiledSiblingFixture() {
  const open = ref(false)
  const innerOpen = ref(false)
  const nextOpen = ref(false)
  return {
    component: {
      setup: () => () => h(ModalSiblings, { state: { open, innerOpen, nextOpen } }),
    },
    open,
    innerOpen,
    nextOpen,
  }
}
type SiblingElements = {
  outer: HTMLElement
  inner: HTMLElement
  outerBackdrop: HTMLElement
  innerBackdrop: HTMLElement
}
function openSiblings(): Promise<ReturnType<typeof siblingFixture> & SiblingElements>
function openSiblings<T extends ReturnType<typeof compiledSiblingFixture>>(
  fixtureFactory: () => T,
): Promise<T & SiblingElements>
async function openSiblings(
  fixtureFactory: typeof siblingFixture | typeof compiledSiblingFixture = siblingFixture,
) {
  const fixture = fixtureFactory()
  await render(fixture.component)
  await userEvent.click(element('#opener'))
  await expect.poll(() => document.querySelector('.modal.show')).not.toBeNull()
  const outer = modalFor('#open-inner')
  const outerBackdrop = element('.modal-backdrop')
  await userEvent.click(element('#open-inner'))
  await expect.poll(() => document.querySelectorAll('.modal.show').length).toBe(2)
  const inner = modalFor('#inner-first')
  const innerBackdrop = [...document.querySelectorAll<HTMLElement>('.modal-backdrop')].find(
    (node) => node !== outerBackdrop,
  )
  if (!innerBackdrop) throw new Error('Missing sibling backdrop')
  await expect.poll(() => inner.contains(document.activeElement)).toBe(true)
  return { ...fixture, outer, inner, outerBackdrop, innerBackdrop }
}

async function closeInner(inner: HTMLElement) {
  await userEvent.click(element('#inner-close'))
  await expect.poll(() => inner.isConnected).toBe(false)
  await expect.poll(() => document.querySelectorAll('.modal-backdrop').length).toBe(1)
}

async function clickDialogGap(layout: 'centered' | 'scrollable') {
  const dialog = element('.modal-dialog')
  await expect.poll(() => dialog.getAnimations().length).toBe(0)
  const box = dialog.getBoundingClientRect()
  const position = { x: box.width / 2, y: layout === 'centered' ? 8 : box.height - 8 }
  expect(document.elementFromPoint(box.left + position.x, box.top + position.y)).toBe(dialog)
  await userEvent.click(dialog, { position })
}

async function expectClosed() {
  await expect.poll(() => document.querySelector('.modal')).toBeNull()
  await expect.poll(() => document.querySelector('.modal-backdrop')).toBeNull()
}

describe.each(['light', 'dark'])('%s modal', (theme) => {
  beforeEach(() => {
    document.documentElement.setAttribute('data-bs-theme', theme)
  })
  afterEach(() => {
    cleanup()
    document.documentElement.removeAttribute('data-bs-theme')
  })

  test('closed fires once after the modal and backdrop leave the DOM', async () => {
    const observations: boolean[] = []
    const closed = vi.fn(() =>
      observations.push(
        document.querySelector('.modal') === null && document.querySelector('.modal-backdrop') === null,
      ),
    )
    const { open } = await openDialog({ onClosed: closed })
    const wrapper = element('.modal')
    expect(closed).not.toHaveBeenCalled()
    open.value = false
    await nextTick()
    expect(wrapper.isConnected).toBe(true)
    expect(closed).not.toHaveBeenCalled()
    await expect.poll(() => closed.mock.calls.length).toBe(1)
    expect(observations).toEqual([true])
    await nextTick()
    expect(closed).toHaveBeenCalledTimes(1)
  })

  test('unmount emits closed only during the close fade', async () => {
    const closed = vi.fn()
    await openDialog({ onClosed: closed })
    cleanup()
    expect(closed).not.toHaveBeenCalled()

    const { open } = await openDialog({ onClosed: closed })
    const wrapper = element('.modal')
    open.value = false
    await nextTick()
    expect(wrapper.isConnected).toBe(true)
    cleanup()
    expect(closed).toHaveBeenCalledTimes(1)
  })

  test('reopening during the fade suppresses closed until the final close', async () => {
    const closed = vi.fn()
    const { open } = await openDialog({ onClosed: closed })
    const wrapper = element('.modal')
    open.value = false
    await nextTick()
    expect(wrapper.isConnected).toBe(true)
    open.value = true
    await nextTick()
    await expect.poll(() => document.querySelector('.modal.show')).not.toBeNull()
    const reopenedAt = performance.now()
    await expect
      .poll(
        () => element('.modal-backdrop').classList.contains('show') && performance.now() - reopenedAt >= 500,
      )
      .toBe(true)
    expect(closed).not.toHaveBeenCalled()
    open.value = false
    await expectClosed()
    expect(closed).toHaveBeenCalledTimes(1)
  })

  test('renders size, status, layout, blur and optional footer classes', async () => {
    const { open } = await openDialog(
      { size: 'lg', status: 'danger', centered: true, scrollable: true },
      {
        footer: () => h('button', 'Save'),
      },
    )
    element('.modal.modal-blur.show')
    element('.modal-dialog.modal-lg.modal-dialog-centered.modal-dialog-scrollable')
    element('.modal-status.bg-danger')
    expect(element('.modal-footer').textContent).toBe('Save')
    open.value = false
    await expectClosed()
    cleanup()
    await openDialog({ size: 'md', blur: false })
    expect(element('.modal').classList.contains('modal-blur')).toBe(false)
    expect(element('.modal-dialog').className).toBe('modal-dialog')
    expect(document.querySelector('.modal-footer')).toBeNull()
    for (const [size, className] of [
      ['sm', 'modal-sm'],
      ['xl', 'modal-xl'],
      ['full', 'modal-full-width'],
    ] as const) {
      cleanup()
      await openDialog({ size })
      expect(element('.modal-dialog').classList.contains(className)).toBe(true)
    }
  })

  test.each(['constructor', '__proto__', 'toString', 'unknown'])(
    'ignores unsupported status %s',
    async (status) => {
      await openDialog({ status: status as TablerColor })
      expect(element('.modal-status').className).toBe('modal-status')
    },
  )

  test.each(['constructor', '__proto__', 'toString', 'unknown'])(
    'ignores unsupported size %s',
    async (size) => {
      await openDialog({ size: size as ModalSize })
      expect(element('.modal-dialog').className).toBe('modal-dialog')
    },
  )

  test('uses the title and header slot as the accessible name and localizes close', async () => {
    const { open } = await openDialog()
    const name = () =>
      document.getElementById(element('[role="dialog"]').getAttribute('aria-labelledby') ?? '')?.textContent
    expect(name()).toBe('Settings')
    expect(element('.btn-close').getAttribute('aria-label')).toBe('Schliessen')
    open.value = false
    await expectClosed()
    cleanup()
    await openDialog({}, { header: () => h('span', 'Display settings') })
    expect(name()).toBe('Display settings')
    expect(element('.modal-title').textContent).not.toContain('Settings')
  })

  test.each([undefined, '#last', '#missing', 'a['])(
    'sets initial focus with selector %s or falls back',
    async (initialFocus) => {
      await openDialog(initialFocus === undefined ? {} : { initialFocus })
      await expect
        .poll(() => document.activeElement)
        .toBe(element(initialFocus === '#last' ? '#last' : '.btn-close'))
    },
  )

  test.each(['disabled', 'hidden'] as const)(
    'falls back from an unfocusable %s initial target',
    async (kind) => {
      await openDialog(
        { initialFocus: '#target' },
        {
          default: () =>
            h(
              'button',
              {
                id: 'target',
                disabled: kind === 'disabled',
                style: kind === 'hidden' ? 'display: none' : undefined,
              },
              'Target',
            ),
        },
      )
      await expect.poll(() => document.activeElement).toBe(element('.btn-close'))
    },
  )

  test('sets initial focus to an element contained in the dialog', async () => {
    const target = document.createElement('button')
    target.id = 'target'
    target.textContent = 'Target'
    await openDialog(
      { initialFocus: target },
      {
        default: () =>
          h('div', {
            ref: (node) => {
              if (node instanceof HTMLElement) node.append(target)
            },
          }),
      },
    )
    await expect.poll(() => document.activeElement).toBe(target)
  })

  test('ignores an initial focus element outside the dialog', async () => {
    const outside = document.createElement('button')
    document.body.append(outside)
    try {
      await openDialog({ initialFocus: outside })
      await expect.poll(() => document.activeElement).toBe(element('.btn-close'))
    } finally {
      outside.remove()
    }
  })

  test('returns focus to the recorded opener after close', async () => {
    const AutoFocused = {
      setup() {
        const button = ref<HTMLElement | null>(null)
        onMounted(() => button.value?.focus())
        return () => h('button', { ref: button }, 'Mounted action')
      },
    }
    // A mounted descendant changes focus before Reka records its own trigger.
    const { opener } = await openDialog({}, { default: () => h(AutoFocused) })
    await userEvent.click(element('.btn-close'))
    await expectClosed()
    await expect.poll(() => document.activeElement).toBe(opener)
  })

  test('closes safely after the opener is removed', async () => {
    const { opener, showOpener } = await openDialog()
    const focus = vi.spyOn(opener, 'focus')
    showOpener.value = false
    await nextTick()
    expect(opener.isConnected).toBe(false)
    await userEvent.click(element('.btn-close'))
    await expectClosed()
    expect(focus).not.toHaveBeenCalled()
    focus.mockRestore()
    expect(document.activeElement).toBe(document.body)
    expect(document.activeElement?.isConnected).toBe(true)
  })

  test('returns focus when mounted open with an outside button focused', async () => {
    const outside = document.createElement('button')
    document.body.append(outside)
    outside.focus()
    try {
      const { component, open } = harness()
      open.value = true
      await render(component)
      await expect.poll(() => document.activeElement).toBe(element('.btn-close'))
      await userEvent.click(element('.btn-close'))
      await expectClosed()
      expect(document.activeElement).toBe(outside)
    } finally {
      outside.remove()
    }
  })

  test('wraps Tab between the first and last buttons', async () => {
    await openDialog()
    element('#last').focus()
    await userEvent.keyboard('{Tab}')
    expect(document.activeElement).toBe(element('.btn-close'))
    await userEvent.keyboard('{Shift>}{Tab}{/Shift}')
    expect(document.activeElement).toBe(element('#last'))
  })

  test('delivers ordinary Tab keydowns to a button inside the modal', async () => {
    const onKeydown = vi.fn<(event: KeyboardEvent) => void>()
    await openDialog({}, { default: () => h('button', { id: 'action', onKeydown }, 'Action') })
    element('#action').focus()
    await userEvent.keyboard('{Tab}')
    expect(onKeydown).toHaveBeenCalledTimes(1)
    expect(onKeydown.mock.calls[0]?.[0].key).toBe('Tab')
  })

  test('focuses the dialog itself when there are no tabbable children', async () => {
    await openDialog({ dismissible: false }, { default: () => h('p', 'Read this message') })
    await expect.poll(() => document.activeElement).toBe(element('[role="dialog"]'))
  })

  test('wraps Tab in both directions including a last contenteditable', async () => {
    const onKeydown = vi.fn<(event: KeyboardEvent) => void>()
    await openDialog(
      {},
      {
        default: () => [
          h('button', { id: 'first', onKeydown }, 'First action'),
          h('div', { id: 'editable', contenteditable: 'true' }, 'Editable text'),
        ],
      },
    )
    const first = element('.btn-close')
    first.focus()
    await userEvent.keyboard('{Shift>}{Tab}{/Shift}')
    expect(document.activeElement).toBe(element('#editable'))
    await userEvent.keyboard('{Tab}')
    expect(document.activeElement).toBe(first)
    element('#first').focus()
    await userEvent.keyboard('{Tab}')
    expect(document.activeElement).toBe(element('#editable'))
    expect(onKeydown).toHaveBeenCalledTimes(1)
    expect(onKeydown.mock.calls[0]?.[0].key).toBe('Tab')
  })

  test('focuses an only contenteditable tab stop on open', async () => {
    await openDialog(
      { dismissible: false },
      { default: () => h('div', { id: 'editable', contenteditable: 'true' }, 'Editable') },
    )
    await expect.poll(() => document.activeElement).toBe(element('#editable'))
  })

  test('wraps a first editable host and excludes false and negative-tabindex editables', async () => {
    await openDialog(
      { dismissible: false },
      {
        default: () => [
          h('div', { contenteditable: 'false' }, 'Not editable'),
          h('div', { id: 'editable', contenteditable: 'true' }, 'Editable'),
          h('button', { id: 'last' }, 'Last'),
          h('div', { contenteditable: 'true', tabindex: -1 }, 'Excluded'),
        ],
      },
    )
    await expect.poll(() => document.activeElement).toBe(element('#editable'))
    await userEvent.keyboard('{Shift>}{Tab}{/Shift}')
    expect(document.activeElement).toBe(element('#last'))
    await userEvent.keyboard('{Tab}')
    expect(document.activeElement).toBe(element('#editable'))
    await userEvent.keyboard('{Tab}')
    expect(document.activeElement).toBe(element('#last'))
    element('[role="dialog"]').focus()
    await userEvent.keyboard('{Tab}')
    expect(document.activeElement).toBe(element('#editable'))
    element('[role="dialog"]').focus()
    await userEvent.keyboard('{Shift>}{Tab}{/Shift}')
    expect(document.activeElement).toBe(element('#last'))
  })

  test('does not count an editable child as a separate last tab stop', async () => {
    await openDialog(
      {},
      {
        default: () =>
          h('div', { id: 'editable', contenteditable: 'true' }, [
            h('div', { contenteditable: 'true' }, 'Nested editable'),
          ]),
      },
    )
    element('.btn-close').focus()
    await userEvent.keyboard('{Shift>}{Tab}{/Shift}')
    expect(document.activeElement).toBe(element('#editable'))
    await userEvent.keyboard('{Tab}')
    expect(document.activeElement).toBe(element('.btn-close'))
  })

  test('reaches the footer past a scrollable body without focusable children', async () => {
    await openDialog(
      { scrollable: true },
      {
        default: () => h('div', { style: 'height: 200vh' }, 'Tall body'),
        footer: () => h('button', { id: 'finish' }, 'Finish'),
      },
    )
    const body = element('.modal-body')
    expect(body.scrollHeight).toBeGreaterThan(body.clientHeight)
    element('.btn-close').focus()
    for (let tabs = 0; tabs < 3 && document.activeElement !== element('#finish'); tabs++) {
      await userEvent.keyboard('{Tab}')
    }
    expect(document.activeElement).toBe(element('#finish'))
  })

  test('returns focus to an SVG opener on close', async () => {
    const { component, open } = harness()
    await render(component)
    const opener = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
    opener.setAttribute('tabindex', '0')
    document.body.append(opener)
    try {
      opener.focus()
      expect(document.activeElement).toBe(opener)
      open.value = true
      await expect.poll(() => document.querySelector('.modal.show')).not.toBeNull()
      await expect.poll(() => document.activeElement).toBe(element('.btn-close'))
      await userEvent.click(element('.btn-close'))
      await expectClosed()
      await expect.poll(() => document.activeElement).toBe(opener)
    } finally {
      opener.remove()
    }
  })

  test('includes SVG tab stops beside contenteditable hosts', async () => {
    await openDialog(
      { dismissible: false },
      {
        default: () => [
          h('div', { id: 'editable', contenteditable: 'true' }, 'Editable'),
          h('svg', { id: 'vector', tabindex: 0, 'aria-label': 'Vector action' }),
        ],
      },
    )
    const vector = document.querySelector('#vector')
    if (!(vector instanceof SVGElement)) throw new Error('Missing SVG')
    element('#editable').focus()
    await userEvent.keyboard('{Shift>}{Tab}{/Shift}')
    expect(document.activeElement).toBe(vector)
    await userEvent.keyboard('{Tab}')
    expect(document.activeElement).toBe(element('#editable'))
  })

  test('does not dismiss a Ctrl-click in the gap', async () => {
    await openDialog({ centered: true })
    const dialog = element('.modal-dialog')
    dialog.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, ctrlKey: true, button: 0 }))
    dialog.dispatchEvent(new MouseEvent('click', { bubbles: true }))
    await nextTick()
    element('.modal.show')
  })

  test('does not dismiss a drag from content into the gap', async () => {
    await openDialog({ centered: true })
    element('.modal-content').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, button: 0 }))
    element('.modal-dialog').dispatchEvent(new MouseEvent('click', { bubbles: true }))
    await nextTick()
    element('.modal.show')
  })

  test.each(['ltr', 'rtl'])('guards only the wrapper scrollbar strip in %s', async (direction) => {
    const previousDir = document.documentElement.getAttribute('dir')
    document.documentElement.setAttribute('dir', direction)
    try {
      await openDialog({}, { default: () => h('div', { style: 'height: 200vh' }, 'Tall body') })
      const wrapper = element('.modal')
      await expect.poll(() => element('.modal-dialog').getAnimations().length).toBe(0)
      expect(wrapper.scrollHeight).toBeGreaterThan(wrapper.clientHeight)
      const box = wrapper.getBoundingClientRect()
      // A 4 px strip: the narrow test viewport leaves only the dialog's 0.5rem margin of bare wrapper at each side.
      Object.defineProperty(wrapper, 'clientWidth', { get: () => box.width - 4 })
      const x = direction === 'rtl' ? 2 : box.width - 2
      wrapper.dispatchEvent(
        new PointerEvent('pointerdown', {
          bubbles: true,
          button: 0,
          pointerType: 'mouse',
          clientX: box.left + x,
          clientY: box.top + box.height / 2,
        }),
      )
      await nextTick()
      element('.modal.show')
      const outside = direction === 'rtl' ? 6 : box.width - 6
      expect(document.elementFromPoint(box.left + outside, box.top + box.height / 2)).toBe(wrapper)
      await userEvent.click(wrapper, { position: { x: outside, y: box.height / 2 } })
      await expectClosed()
    } finally {
      if (previousDir === null) document.documentElement.removeAttribute('dir')
      else document.documentElement.setAttribute('dir', previousDir)
    }
  })

  test.each(['escape', 'backdrop', 'centered', 'scrollable'] as const)(
    'dismisses with %s',
    async (action) => {
      await openDialog({ centered: action === 'centered', scrollable: action === 'scrollable' })
      if (action === 'escape') await userEvent.keyboard('{Escape}')
      else if (action === 'backdrop') await userEvent.click(element('.modal'), { position: { x: 2, y: 2 } })
      else await clickDialogGap(action)
      await expectClosed()
    },
  )

  test.each(['centered', 'scrollable'] as const)(
    'blocks dismissal for non-dismissible %s dialogs but exposes slot close',
    async (layout) => {
      await openDialog(
        { dismissible: false, [layout]: true },
        {
          footer: ({ close }) => h('button', { id: 'finish', onClick: close }, 'Finish'),
        },
      )
      expect(document.querySelector('.btn-close')).toBeNull()
      await userEvent.keyboard('{Escape}')
      await nextTick()
      element('.modal.show')
      await userEvent.click(element('.modal'), { position: { x: 2, y: 2 } })
      await nextTick()
      element('.modal.show')
      await clickDialogGap(layout)
      await nextTick()
      element('.modal.show')
      await userEvent.click(element('#finish'))
      await expectClosed()
    },
  )

  test('keeps focus inside the modal after Tab from a nested dropdown', async () => {
    await openDialog({}, { default: () => h(SpikeDropdown, { items: ['Inspect', 'Export'] }) })
    await userEvent.click(element('.dropdown-toggle'))
    const item = element('[role="menuitem"]')
    item.focus()
    expect(document.activeElement).toBe(item)
    await userEvent.keyboard('{Tab}')
    await expect.poll(() => element('[role="dialog"]').contains(document.activeElement)).toBe(true)
    element('.modal.show')
  })

  test('leaves Tab in a nested modal to its own layer including editable hosts', async () => {
    const innerOpen = ref(false)
    await openDialog(
      {},
      {
        default: () => [
          h('button', { id: 'open-inner', onClick: () => (innerOpen.value = true) }, 'Open inner'),
          h(TModal, { title: 'Inner', open: innerOpen.value }, () => [
            h('button', { id: 'inner-first' }, 'Inner action'),
            h('div', { id: 'inner-editable', contenteditable: 'true' }, 'Editable'),
          ]),
        ],
      },
    )
    await userEvent.click(element('#open-inner'))
    await expect.poll(() => document.querySelectorAll('body > .modal.show').length).toBe(2)
    element('#inner-first').focus()
    await userEvent.keyboard('{Tab}')
    expect(document.activeElement).toBe(element('#inner-editable'))
  })

  test('stacks nested modals above the outer and positions them by the viewport', async () => {
    const fixture = nestedFixture()
    await render(fixture.component)
    await userEvent.click(element('#opener'))
    const outer = element('.modal')
    await expect.poll(() => outer.getAnimations({ subtree: true }).length).toBe(0)
    outer.scrollTop = 100
    expect(outer.scrollTop).toBeGreaterThan(0)
    // A programmatic click preserves the outer scroll position before opening.
    element('#open-inner').click()
    await expect.poll(() => document.querySelectorAll('.modal.show').length).toBe(2)
    const inner = modalFor('#inner-first')
    await expect.poll(() => inner.getAnimations({ subtree: true }).length).toBe(0)
    expect(outer.scrollTop).toBeGreaterThan(0)
    expect(inner.parentElement).toBe(document.body)
    expect(inner.getBoundingClientRect().top).toBe(0)
    expect(inner.getBoundingClientRect().height).toBe(window.innerHeight)
    const backdrop = [...document.querySelectorAll<HTMLElement>('.modal-backdrop')].at(-1)
    if (!backdrop) throw new Error('Missing inner backdrop')
    expect(Number(getComputedStyle(backdrop).zIndex)).toBeGreaterThan(Number(getComputedStyle(outer).zIndex))
    expect(Number(getComputedStyle(inner).zIndex)).toBeGreaterThan(Number(getComputedStyle(backdrop).zIndex))
    const dialog = inner.querySelector<HTMLElement>('[role="dialog"]')
    if (!dialog) throw new Error('Missing inner dialog')
    const box = dialog.getBoundingClientRect()
    expect(
      dialog.contains(document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2)),
    ).toBe(true)
  })

  test('makes lower layers inert and releases the outer when the inner closes', async () => {
    const { outer, inner } = await openNested()
    expect(outer.inert).toBe(true)
    expect(inner.inert).toBe(false)
    await closeInner(inner)
    expect(outer.inert).toBe(false)
    expect(outer.classList.contains('show')).toBe(true)
  })

  test('only the topmost modal traps Tab in both directions', async () => {
    const { inner, outer } = await openNested()
    element('#inner-last').focus()
    await userEvent.keyboard('{Tab}')
    expect(document.activeElement).toBe(inner.querySelector('.btn-close'))
    expect(outer.contains(document.activeElement)).toBe(false)
    await userEvent.keyboard('{Shift>}{Tab}{/Shift}')
    expect(document.activeElement).toBe(element('#inner-last'))
    expect(outer.contains(document.activeElement)).toBe(false)
  })

  test('only the topmost modal takes Escape', async () => {
    const { inner, outer, update, innerUpdate } = await openNested()
    await userEvent.keyboard('{Escape}')
    await expect.poll(() => inner.isConnected).toBe(false)
    expect(outer.classList.contains('show')).toBe(true)
    expect(innerUpdate).toHaveBeenCalledWith(false)
    expect(update).not.toHaveBeenCalledWith(false)
    await userEvent.keyboard('{Escape}')
    await expectClosed()
    expect(update).toHaveBeenCalledWith(false)
  })

  test('a non-dismissible topmost modal blocks Escape for both layers', async () => {
    const { inner, outer, update, innerUpdate } = await openNested(false)
    await userEvent.keyboard('{Escape}')
    await nextTick()
    expect(inner.classList.contains('show')).toBe(true)
    expect(outer.classList.contains('show')).toBe(true)
    expect(innerUpdate).not.toHaveBeenCalledWith(false)
    expect(update).not.toHaveBeenCalledWith(false)
  })

  test('only the topmost modal takes a backdrop click', async () => {
    const { inner, outer, update } = await openNested()
    await userEvent.click(inner, { position: { x: 2, y: 2 } })
    await expect.poll(() => inner.isConnected).toBe(false)
    expect(outer.classList.contains('show')).toBe(true)
    expect(update).not.toHaveBeenCalledWith(false)
  })

  test('returns focus to the inner opener in the outer modal', async () => {
    const { inner } = await openNested()
    await closeInner(inner)
    expect(document.activeElement).toBe(element('#open-inner'))
  })

  test.each(['escape', 'unmount'] as const)(
    'a sibling opened with nothing focused returns focus to the modal below on %s',
    async (how) => {
      const fixture = siblingFixture()
      await render(fixture.component)
      await userEvent.click(element('#opener'))
      await expect.poll(() => document.querySelector('.modal.show')).not.toBeNull()
      const outer = modalFor('#open-inner')
      await expect.poll(() => outer.contains(document.activeElement)).toBe(true)
      ;(document.activeElement as HTMLElement).blur()
      expect(document.activeElement).toBe(document.body)
      fixture.innerOpen.value = true
      await expect.poll(() => document.querySelectorAll('.modal.show').length).toBe(2)
      const inner = modalFor('#inner-first')
      await expect.poll(() => inner.contains(document.activeElement)).toBe(true)
      if (how === 'escape') {
        await userEvent.keyboard('{Escape}')
      } else {
        fixture.showInner.value = false
      }
      await expect.poll(() => inner.isConnected).toBe(false)
      await expect.poll(() => document.activeElement).toBe(outer.querySelector('[role="dialog"]'))
    },
  )

  test('falls back to the outer dialog when the inner opener is gone', async () => {
    const { inner, outer, showInnerOpener } = await openNested()
    showInnerOpener.value = false
    await nextTick()
    await closeInner(inner)
    expect(document.activeElement).toBe(outer.querySelector('[role="dialog"]'))
    await userEvent.keyboard('{Tab}')
    expect(document.activeElement).toBe(outer.querySelector('.btn-close'))
  })

  test('closing the outer removes the inner at once and returns focus to the page opener', async () => {
    const { open, outer, inner, innerBackdrop } = await openNested()
    element('#inner-first').focus()
    open.value = false
    await nextTick()
    expect(outer.isConnected).toBe(true)
    expect(outer.classList.contains('show')).toBe(false)
    expect(inner.isConnected).toBe(false)
    expect(innerBackdrop.isConnected).toBe(false)
    await expectClosed()
    await expect.poll(() => document.activeElement).toBe(element('#opener'))
  })

  test('unmounting an open modal returns focus to its page opener', async () => {
    const show = ref(true)
    const open = ref(false)
    await render({
      setup: () => () => [
        h('button', { id: 'opener', onClick: () => (open.value = true) }, 'Open modal'),
        show.value ? h(TModal, { title: 'Removable', open: open.value }) : null,
      ],
    })
    await userEvent.click(element('#opener'))
    await expect.poll(() => element('[role="dialog"]').contains(document.activeElement)).toBe(true)
    show.value = false
    await expectClosed()
    expect(open.value).toBe(true)
    await expect.poll(() => document.activeElement).toBe(element('#opener'))
  })

  test('a sibling opened after a close owns focus and inherits the deferred opener', async () => {
    const { inner, nextOpen } = await openSiblings()
    await userEvent.click(element('#open-next'))
    await nextTick()
    await new Promise((resolve) => setTimeout(resolve, 0))
    expect(document.activeElement).toBe(element('#c-second'))
    await expect.poll(() => inner.isConnected).toBe(false)
    expect(document.activeElement).toBe(element('#c-second'))
    nextOpen.value = false
    await expect.poll(() => document.querySelectorAll('.modal').length).toBe(1)
    await expect.poll(() => document.activeElement).toBe(element('#open-inner'))
  })

  test('a sibling opened after a close owns focus and inherits the deferred opener in a compiled template', async () => {
    const { inner, nextOpen } = await openSiblings(compiledSiblingFixture)
    await userEvent.click(element('#open-next'))
    await nextTick()
    await new Promise((resolve) => setTimeout(resolve, 0))
    expect(document.activeElement).toBe(element('#c-second'))
    await expect.poll(() => inner.isConnected).toBe(false)
    expect(document.activeElement).toBe(element('#c-second'))
    nextOpen.value = false
    await expect.poll(() => document.querySelectorAll('.modal').length).toBe(1)
    await expect.poll(() => document.activeElement).toBe(element('#open-inner'))
  })

  test('a modal unmounted after its close keeps the close-time snapshot', async () => {
    const { inner, innerOpen, nextOpen, showInner } = await openSiblings()
    nextOpen.value = true
    await expect.poll(() => document.querySelectorAll('.modal.show').length).toBe(3)
    await expect.poll(() => document.activeElement).toBe(element('#c-second'))
    innerOpen.value = false
    await nextTick()
    showInner.value = false
    await nextTick()
    await new Promise((resolve) => setTimeout(resolve, 50))
    expect(inner.isConnected).toBe(false)
    expect(document.activeElement).toBe(element('#c-second'))
    nextOpen.value = false
    await expect.poll(() => document.querySelectorAll('.modal').length).toBe(1)
    await expect.poll(() => document.activeElement).toBe(element('#open-inner'))
  })

  test('chains each backdrop on its own modal when both close in one tick', async () => {
    const { open, innerOpen, outer, inner, outerBackdrop, innerBackdrop } = await openSiblings()
    await expect
      .poll(() => [outer, inner].every((node) => node.getAnimations({ subtree: true }).length === 0))
      .toBe(true)
    innerOpen.value = false
    open.value = false
    await nextTick()
    expect(outer.isConnected).toBe(true)
    expect(inner.isConnected).toBe(true)
    expect(outer.classList.contains('show')).toBe(false)
    expect(inner.classList.contains('show')).toBe(false)
    const pairs = [
      [outer, outerBackdrop],
      [inner, innerBackdrop],
    ] as const
    await expect
      .poll(() => {
        for (const [modal, backdrop] of pairs) {
          if (modal.isConnected) expect(backdrop.isConnected).toBe(true)
        }
        return pairs.every(([modal, backdrop]) => !modal.isConnected && !backdrop.isConnected)
      })
      .toBe(true)
    await expectClosed()
    await expect.poll(() => document.activeElement).toBe(element('#opener'))
  })

  test('keeps nesting order when both modals mount open', async () => {
    const fixture = nestedFixture()
    fixture.open.value = true
    fixture.innerOpen.value = true
    await render(fixture.component)
    await expect.poll(() => document.querySelectorAll('.modal.show').length).toBe(2)
    const outer = modalFor('#open-inner')
    const inner = modalFor('#inner-first')
    expect(Number(getComputedStyle(inner).zIndex)).toBeGreaterThan(Number(getComputedStyle(outer).zIndex))
    expect(outer.inert).toBe(true)
    expect(inner.inert).toBe(false)
  })

  test('hands a covered sibling modal its opener back after the modal above closes', async () => {
    const lowerOpen = ref(false)
    const upperOpen = ref(false)
    await render({
      setup: () => () => [
        h('button', { id: 'opener', onClick: () => (lowerOpen.value = true) }, 'Open lower'),
        h(
          TModal,
          {
            title: 'Lower',
            open: lowerOpen.value,
            'onUpdate:open': (value: boolean) => (lowerOpen.value = value),
          },
          () => h('button', { id: 'open-upper', onClick: () => (upperOpen.value = true) }, 'Open upper'),
        ),
        h(
          TModal,
          {
            title: 'Upper',
            open: upperOpen.value,
            'onUpdate:open': (value: boolean) => (upperOpen.value = value),
          },
          () => h('button', { id: 'upper-first' }, 'Upper action'),
        ),
      ],
    })
    await userEvent.click(element('#opener'))
    await expect.poll(() => document.querySelector('.modal.show')).not.toBeNull()
    await userEvent.click(element('#open-upper'))
    await expect.poll(() => document.querySelectorAll('.modal.show').length).toBe(2)
    const upper = modalFor('#upper-first')
    await expect.poll(() => upper.contains(document.activeElement)).toBe(true)
    lowerOpen.value = false
    await expect.poll(() => document.querySelectorAll('.modal').length).toBe(1)
    expect(upper.contains(document.activeElement)).toBe(true)
    upperOpen.value = false
    await expectClosed()
    await expect.poll(() => document.activeElement).toBe(element('#opener'))
  })

  test('a reopen before the focus return keeps focus in the modal', async () => {
    const { open, opener } = await openDialog()
    await expect.poll(() => element('[role="dialog"]').contains(document.activeElement)).toBe(true)
    const openerFocus = vi.fn()
    opener.addEventListener('focus', openerFocus)
    open.value = false
    await nextTick()
    open.value = true
    await nextTick()
    await new Promise((resolve) => setTimeout(resolve, 50))
    expect(openerFocus).not.toHaveBeenCalled()
    await expect.poll(() => element('[role="dialog"]').contains(document.activeElement)).toBe(true)
    element('.btn-close').click()
    await expectClosed()
    await expect.poll(() => document.activeElement).toBe(opener)
  })

  test('audits the nested state and contracts every emitted class', async () => {
    await openNested()
    expectClassContract(document.body)
    // Contrast comes from Tabler's unchanged palette; the ADR documents this per fixture.
    await expectNoAxeViolations(document.body, { rules: { 'color-contrast': { enabled: false } } })
  })

  test('portals a nested dropdown into the dialog and selecting keeps the modal open', async () => {
    await openDialog({}, { default: () => h(SpikeDropdown, { items: ['Inspect', 'Export'] }) })
    await userEvent.click(element('.dropdown-toggle'))
    const menu = element('.dropdown-menu.show')
    expect(menu.closest('[role="dialog"]')).toBe(element('[role="dialog"]'))
    await userEvent.click(element('.dropdown-item'))
    await expect.poll(() => document.querySelector('.dropdown-menu')).toBeNull()
    element('.modal.show')
  })

  test('retains the closing fade and then removes modal and backdrop and emits false', async () => {
    const { update } = await openDialog()
    const modal = element('.modal')
    const backdrop = element('.modal-backdrop')
    await expect.poll(() => modal.getAnimations({ subtree: true }).length).toBe(0)
    element('.btn-close').click()
    await nextTick()
    expect(modal.classList.contains('show')).toBe(false)
    expect(modal.isConnected).toBe(true)
    expect(modal.inert).toBe(true)
    await new Promise<void>((resolve) =>
      requestAnimationFrame(() => {
        resolve()
      }),
    )
    expect(modal.getAnimations({ subtree: true }).length).toBeGreaterThan(0)
    expect(backdrop.isConnected).toBe(true)
    expect(update).toHaveBeenCalledWith(false)
    await expectClosed()
  })

  test('reopens during the fade with one visible modal and backdrop', async () => {
    const { open } = await openDialog()
    const modal = element('.modal')
    await expect.poll(() => modal.getAnimations({ subtree: true }).length).toBe(0)
    open.value = false
    await nextTick()
    expect(modal.isConnected).toBe(true)
    expect(modal.classList.contains('show')).toBe(false)
    open.value = true
    await nextTick()
    await expect.poll(() => document.querySelectorAll('.modal.show').length).toBe(1)
    await expect.poll(() => document.querySelectorAll('.modal-backdrop.show').length).toBe(1)
  })

  test.each(['centered', 'scrollable', 'non-dismissible', 'header'] as const)(
    'audits %s accessibility',
    async (variant) => {
      await openDialog(
        {
          centered: variant === 'centered',
          scrollable: variant === 'scrollable',
          dismissible: variant !== 'non-dismissible',
        },
        {
          default: () =>
            h('p', { style: variant === 'scrollable' ? 'height: 200vh' : undefined }, 'Read this message'),
          ...(variant === 'header' ? { header: () => h('span', 'Display settings') } : {}),
        },
      )
      if (variant === 'scrollable') {
        const body = element('.modal-body')
        expect(body.scrollHeight).toBeGreaterThan(body.clientHeight)
        expect(body.querySelector('button, a, input, [tabindex]')).toBeNull()
      }
      // Contrast comes from Tabler's unchanged palette; the ADR documents this per fixture.
      await expectNoAxeViolations(element('.modal'), { rules: { 'color-contrast': { enabled: false } } })
    },
  )

  test.each([false, true])(
    'audits accessibility and the class contract with status and footer=%s',
    async (withExtras) => {
      await openDialog(
        withExtras ? { status: 'danger' } : {},
        withExtras ? { footer: () => h('button', 'Save') } : {},
      )
      expectClassContract(document.body)
      // Contrast comes from Tabler's unchanged palette; the ADR documents this per fixture.
      await expectNoAxeViolations(element('.modal'), { rules: { 'color-contrast': { enabled: false } } })
    },
  )
})
