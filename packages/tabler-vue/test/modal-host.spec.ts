import { userEvent } from 'vitest/browser'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { cleanup, render } from 'vitest-browser-vue'
import {
  createApp,
  defineComponent,
  h,
  nextTick,
  onMounted,
  reactive,
  ref,
  type Component,
  type VNode,
} from 'vue'
import { TModal, TModalHost, useModal, type ModalHandle, type ModalOptions } from '../src/index'
import { expectNoAxeViolations } from './support/axe'
import { expectClassContract } from './support/class-contract'

function element(selector: string): HTMLElement {
  const found = document.querySelector(selector)
  if (!(found instanceof HTMLElement)) throw new Error(`Missing element: ${selector}`)
  return found
}
function dialogs(): HTMLElement[] {
  return [...document.querySelectorAll<HTMLElement>('[role="dialog"]')]
}
async function shown(count = 1) {
  await expect.poll(() => document.querySelectorAll('.modal.show').length).toBe(count)
}
async function gone() {
  await expect.poll(() => document.querySelector('.modal-backdrop')).toBeNull()
  expect(document.querySelector('.modal')).toBeNull()
}

const RenameForm = defineComponent({
  props: { name: { type: String, default: '' } },
  emits: ['close'],
  setup(props, { emit }) {
    return () =>
      h('div', [
        h('p', { id: 'rename-name' }, props.name),
        h(
          'button',
          {
            id: 'rename-save',
            type: 'button',
            onClick: () => {
              emit('close', `${props.name} (renamed)`)
            },
          },
          'Save',
        ),
        h(
          'button',
          {
            id: 'rename-plain',
            type: 'button',
            onClick: () => {
              emit('close')
            },
          },
          'Done',
        ),
      ])
  },
})
const RenameFooter = defineComponent({
  props: { name: { type: String, default: '' } },
  emits: ['close'],
  setup(props, { emit }) {
    return () =>
      h(
        'button',
        {
          id: 'footer-apply',
          type: 'button',
          class: 'btn btn-primary',
          onClick: () => {
            emit('close', props.name)
          },
        },
        'Apply',
      )
  },
})

interface Opened {
  handle: ModalHandle<string>
  results: (string | undefined)[]
}

// The TModal children the host still renders: a closed request must leave the list.
function countModals(node: unknown): number {
  if (!node || typeof node !== 'object') return 0
  const vnode = node as VNode
  if (vnode.type === TModal) return 1
  return Array.isArray(vnode.children)
    ? vnode.children.reduce<number>((total, child) => total + countModals(child), 0)
    : 0
}

async function hostFixture() {
  const visible = ref(true)
  let hostVnode: VNode | undefined
  let api!: ReturnType<typeof useModal>
  const opened: Opened[] = []
  function openWith(component: Component, options: ModalOptions): Opened {
    const handle = api.open<string>(component, options)
    const entry: Opened = { handle, results: [] }
    void handle.result.then((value) => entry.results.push(value))
    opened.push(entry)
    return entry
  }
  const Caller = defineComponent({
    setup() {
      api = useModal()
      return () =>
        h(
          'button',
          {
            id: 'caller',
            type: 'button',
            onClick: () => openWith(RenameForm, { title: 'Rename draft', props: { name: 'Q3 report' } }),
          },
          'Rename',
        )
    },
  })
  await render({
    setup: () => () =>
      visible.value
        ? h(
            TModalHost,
            {
              onVnodeMounted: (vnode: VNode) => {
                hostVnode = vnode
              },
            },
            () => h(Caller),
          )
        : null,
  })
  return {
    visible,
    opened,
    openWith,
    api: () => api,
    hostModals: () => countModals(hostVnode?.component?.subTree),
  }
}

describe.each(['light', 'dark'])('%s modal host', (theme) => {
  beforeEach(() => {
    document.documentElement.setAttribute('data-bs-theme', theme)
  })
  afterEach(() => {
    cleanup()
    document.documentElement.removeAttribute('data-bs-theme')
  })

  test('opens the component in a titled modal with its props', async () => {
    const fixture = await hostFixture()
    await userEvent.click(element('#caller'))
    await shown()
    const dialog = element('[role="dialog"]')
    expect(document.getElementById(dialog.getAttribute('aria-labelledby') ?? '')?.textContent).toBe(
      'Rename draft',
    )
    expect(element('.modal-body #rename-name').textContent).toBe('Q3 report')
    expect(document.querySelector('.modal-footer')).toBeNull()
    expect(fixture.opened).toHaveLength(1)
  })

  test('a component close with a result resolves it and focus returns to the caller', async () => {
    const fixture = await hostFixture()
    await userEvent.click(element('#caller'))
    await shown()
    await userEvent.click(element('#rename-save'))
    await expect.poll(() => fixture.opened[0]?.results).toEqual(['Q3 report (renamed)'])
    await gone()
    await expect.poll(() => document.activeElement).toBe(element('#caller'))
  })

  test('a component close without a result resolves undefined', async () => {
    const fixture = await hostFixture()
    await userEvent.click(element('#caller'))
    await shown()
    await userEvent.click(element('#rename-plain'))
    await expect.poll(() => fixture.opened[0]?.results).toEqual([undefined])
    await gone()
  })

  test('the footer component renders in the footer with the same props and close', async () => {
    const fixture = await hostFixture()
    const entry = fixture.openWith(RenameForm, {
      title: 'Rename draft',
      props: { name: 'Q4 plan' },
      footer: RenameFooter,
    })
    await shown()
    expect(element('.modal-footer #footer-apply').textContent).toBe('Apply')
    await userEvent.click(element('#footer-apply'))
    await expect.poll(() => entry.results).toEqual(['Q4 plan'])
    await gone()
  })

  test('reactive props update the open component', async () => {
    const fixture = await hostFixture()
    const props = reactive({ name: 'Q3 report' })
    fixture.openWith(RenameForm, { title: 'Rename draft', props })
    await shown()
    props.name = 'Q3 summary'
    await expect.poll(() => element('#rename-name').textContent).toBe('Q3 summary')
  })

  test('handle.close resolves with its result, once', async () => {
    const fixture = await hostFixture()
    const entry = fixture.openWith(RenameForm, { title: 'Rename draft' })
    await shown()
    entry.handle.close('from code')
    entry.handle.close('again')
    await expect.poll(() => entry.results).toEqual(['from code'])
    await gone()
    await expect(entry.handle.result).resolves.toBe('from code')
  })

  test.each(['Escape', 'outside', 'close'])('%s resolves undefined', async (action) => {
    const fixture = await hostFixture()
    const entry = fixture.openWith(RenameForm, { title: 'Rename draft' })
    await shown()
    if (action === 'Escape') await userEvent.keyboard('{Escape}')
    else await userEvent.click(element(action === 'outside' ? '.modal' : '.btn-close'))
    await expect.poll(() => entry.results).toEqual([undefined])
    await gone()
  })

  test('dismissible: false holds Escape, outside presses and the close button', async () => {
    const fixture = await hostFixture()
    const entry = fixture.openWith(RenameForm, { title: 'Rename draft', dismissible: false })
    await shown()
    expect(document.querySelector('.btn-close')).toBeNull()
    await userEvent.keyboard('{Escape}')
    await userEvent.click(element('.modal'))
    await nextTick()
    expect(entry.results).toEqual([])
    expect(document.querySelector('.modal.show')).not.toBeNull()
    await userEvent.click(element('#rename-save'))
    await expect.poll(() => entry.results).toEqual([' (renamed)'])
  })

  test('modal options reach the dialog', async () => {
    const fixture = await hostFixture()
    fixture.openWith(RenameForm, {
      title: 'Rename draft',
      size: 'lg',
      status: 'danger',
      centered: true,
      scrollable: true,
      blur: false,
      initialFocus: '#rename-plain',
    })
    await shown()
    const modalDialog = element('.modal-dialog')
    expect(modalDialog.classList.contains('modal-lg')).toBe(true)
    expect(modalDialog.classList.contains('modal-dialog-centered')).toBe(true)
    expect(modalDialog.classList.contains('modal-dialog-scrollable')).toBe(true)
    expect(element('.modal-status').classList.contains('bg-danger')).toBe(true)
    expect(element('.modal').classList.contains('modal-blur')).toBe(false)
    await expect.poll(() => document.activeElement).toBe(element('#rename-plain'))
  })

  test('defaults: medium, blurred, dismissible, first focusable', async () => {
    const fixture = await hostFixture()
    fixture.openWith(RenameForm, { title: 'Rename draft' })
    await shown()
    expect(element('.modal-dialog').className).toBe('modal-dialog')
    expect(element('.modal').classList.contains('modal-blur')).toBe(true)
    expect(document.querySelector('.modal-status')).toBeNull()
    expect(document.querySelector('.btn-close')).not.toBeNull()
  })

  test('a modal opened from a host modal stacks above it and focus returns down the stack', async () => {
    const fixture = await hostFixture()
    const Nested = defineComponent({
      emits: ['close'],
      setup(_, { emit }) {
        const modal = useModal()
        return () =>
          h('div', [
            h(
              'button',
              {
                id: 'nested-open',
                type: 'button',
                onClick: () => {
                  modal.open(RenameForm, { title: 'Second', props: { name: 'inner' } })
                },
              },
              'Open another',
            ),
            h(
              'button',
              {
                id: 'nested-done',
                type: 'button',
                onClick: () => {
                  emit('close', 'outer done')
                },
              },
              'Done',
            ),
          ])
      },
    })
    await userEvent.click(element('#caller'))
    await shown()
    fixture.opened.pop()?.handle.close()
    await gone()
    const outer = fixture.openWith(Nested, { title: 'First' })
    await shown()
    await userEvent.click(element('#nested-open'))
    await shown(2)
    const [first, second] = [...document.querySelectorAll<HTMLElement>('.modal')]
    expect(first?.inert).toBe(true)
    expect(second?.inert).toBe(false)
    expect(dialogs().at(-1)?.contains(document.activeElement)).toBe(true)
    await userEvent.keyboard('{Escape}')
    await shown(1)
    await expect.poll(() => document.activeElement).toBe(element('#nested-open'))
    expect(element('.modal').inert).toBe(false)
    await userEvent.click(element('#nested-done'))
    await expect.poll(() => outer.results).toEqual(['outer done'])
    await gone()
  })

  test('closeAll resolves every open modal undefined', async () => {
    const fixture = await hostFixture()
    const a = fixture.openWith(RenameForm, { title: 'First' })
    const b = fixture.openWith(RenameForm, { title: 'Second' })
    await shown(2)
    fixture.api().closeAll()
    await expect.poll(() => [a.results, b.results]).toEqual([[undefined], [undefined]])
    await gone()
  })

  test('a closed request leaves the host after its fade', async () => {
    const fixture = await hostFixture()
    const entry = fixture.openWith(RenameForm, { title: 'Rename draft' })
    await shown()
    const backdrop = element('.modal-backdrop')
    entry.handle.close()
    await expect.poll(() => entry.results).toEqual([undefined])
    expect(backdrop.isConnected).toBe(true)
    await gone()
    expect(dialogs()).toHaveLength(0)
    expect(fixture.hostModals()).toBe(0)
  })

  test('a close in the same tick as open resolves and leaves nothing behind', async () => {
    const fixture = await hostFixture()
    const entry = fixture.openWith(RenameForm, { title: 'Rename draft' })
    entry.handle.close('at once')
    await expect.poll(() => entry.results).toEqual(['at once'])
    await nextTick()
    await nextTick()
    expect(document.querySelector('.modal')).toBeNull()
    expect(fixture.hostModals()).toBe(0)
  })

  test('a component that closes while mounting resolves and releases the page', async () => {
    const fixture = await hostFixture()
    const Instant = defineComponent({
      emits: ['close'],
      setup(_, { emit }) {
        onMounted(() => {
          emit('close', 'mounted')
        })
        return () => h('p', 'Instant')
      },
    })
    const entry = fixture.openWith(Instant, { title: 'Instant' })
    await expect.poll(() => entry.results).toEqual(['mounted'])
    await expect.poll(() => fixture.hostModals()).toBe(0)
    await expect.poll(() => document.querySelector('.modal, .modal-backdrop')).toBeNull()
    await expect.poll(() => document.body.style.pointerEvents).toBe('')
    expect(document.body.style.overflow).toBe('')
    await userEvent.click(element('#caller'))
    await shown()
    expect(element('.modal-title').textContent).toBe('Rename draft')
  })

  test('closeAll in the same tick as open leaves nothing behind', async () => {
    const fixture = await hostFixture()
    const a = fixture.openWith(RenameForm, { title: 'First' })
    const b = fixture.openWith(RenameForm, { title: 'Second' })
    fixture.api().closeAll()
    await expect.poll(() => [a.results, b.results]).toEqual([[undefined], [undefined]])
    await nextTick()
    await nextTick()
    expect(fixture.hostModals()).toBe(0)
  })

  test('closing a lower modal by handle keeps the upper one open and live', async () => {
    const fixture = await hostFixture()
    const lower = fixture.openWith(RenameForm, { title: 'First' })
    const upper = fixture.openWith(RenameForm, { title: 'Second', props: { name: 'upper' } })
    await shown(2)
    lower.handle.close('lower')
    await expect.poll(() => lower.results).toEqual(['lower'])
    await expect.poll(() => document.querySelectorAll('.modal').length).toBe(1)
    expect(element('.modal').inert).toBe(false)
    expect(element('.modal-title').textContent).toBe('Second')
    await expect.poll(() => fixture.hostModals()).toBe(1)
    await userEvent.click(element('#rename-save'))
    await expect.poll(() => upper.results).toEqual(['upper (renamed)'])
    await gone()
    expect(fixture.hostModals()).toBe(0)
  })

  test('closeAll on a stack returns focus to the caller', async () => {
    const fixture = await hostFixture()
    await userEvent.click(element('#caller'))
    await shown()
    fixture.openWith(RenameForm, { title: 'Second' })
    await shown(2)
    fixture.api().closeAll()
    await gone()
    await expect.poll(() => document.activeElement).toBe(element('#caller'))
  })

  test('unmount resolves every pending result and later opens resolve at once', async () => {
    const errors = vi.spyOn(console, 'error').mockImplementation(() => {})
    const warnings = vi.spyOn(console, 'warn').mockImplementation(() => {})
    try {
      const fixture = await hostFixture()
      const a = fixture.openWith(RenameForm, { title: 'First' })
      const b = fixture.openWith(RenameForm, { title: 'Second' })
      await shown(2)
      fixture.visible.value = false
      await nextTick()
      await gone()
      await expect.poll(() => [a.results, b.results]).toEqual([[undefined], [undefined]])
      const late = fixture.api().open(RenameForm, { title: 'Late' })
      await expect(late.result).resolves.toBeUndefined()
      late.close()
      expect(errors).not.toHaveBeenCalled()
      expect(warnings).not.toHaveBeenCalled()
    } finally {
      errors.mockRestore()
      warnings.mockRestore()
    }
  })

  test('opening a component raises no Vue warnings', async () => {
    const warnings = vi.spyOn(console, 'warn').mockImplementation(() => {})
    try {
      const fixture = await hostFixture()
      fixture.openWith(RenameForm, {
        title: 'Rename draft',
        props: { name: 'Q3 report' },
        footer: RenameFooter,
      })
      await shown()
      expect(warnings).not.toHaveBeenCalled()
    } finally {
      warnings.mockRestore()
    }
  })

  test('useModal throws immediately without a host or injection context', () => {
    const app = createApp({ render: () => null })
    expect(() => app.runWithContext(() => useModal())).toThrow('useModal() needs a TModalHost ancestor')
    expect(() => useModal()).toThrow(/^useModal\(\) must be called in setup\(\)$/)
  })

  test('audits accessibility and classes on an open host modal', async () => {
    const fixture = await hostFixture()
    fixture.openWith(RenameForm, {
      title: 'Rename draft',
      props: { name: 'Q3 report' },
      footer: RenameFooter,
      status: 'danger',
    })
    await shown()
    expectClassContract(document.body)
    // Contrast comes from Tabler's unchanged palette, as for TModal.
    await expectNoAxeViolations(element('.modal'), { rules: { 'color-contrast': { enabled: false } } })
  })
})
