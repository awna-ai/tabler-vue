import { userEvent } from 'vitest/browser'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { cleanup, render } from 'vitest-browser-vue'
import { defineComponent, h, nextTick, shallowRef } from 'vue'
import { TClipboard, provideTablerVue } from '../src/index'
import { loadClipboard } from '../src/widgets/clipboard'
import { expectNoAxeViolations } from './support/axe'
import { expectClassContract } from './support/class-contract'
import { bodyChildren, expectWidgetReleased } from './support/widget-lifecycle'

function button(root: ParentNode): HTMLButtonElement {
  const found = root.querySelector('button')
  if (!found) throw new Error('Missing button')
  return found
}
function part(root: ParentNode, selector: string): HTMLElement {
  const found = root.querySelector<HTMLElement>(selector)
  if (!found) throw new Error(`Missing ${selector}`)
  return found
}

async function loaded(root: ParentNode) {
  const Clipboard = await loadClipboard()
  await expect.poll(() => Clipboard.getInstance(button(root))).not.toBeNull()
  return Clipboard
}

function stubWrite(result: 'resolve' | 'reject' = 'resolve') {
  return vi
    .spyOn(navigator.clipboard, 'writeText')
    .mockImplementation(() =>
      result === 'resolve' ? Promise.resolve() : Promise.reject(new Error('denied')),
    )
}

async function renderClipboard(
  props: Record<string, unknown> = {},
  slots: Record<string, () => unknown> = {},
) {
  const text = shallowRef('npm install tabler-vue')
  const events: string[] = []
  const screen = await render({
    render: () =>
      h(
        TClipboard,
        {
          text: text.value,
          onCopied: () => events.push('copied'),
          'onCopy-error': () => events.push('copy-error'),
          ...props,
        },
        slots,
      ),
  })
  return { screen, text, events, root: screen.container }
}

function themed(name: string, body: () => void): void {
  describe.each(['light', 'dark'])(`%s ${name}`, (theme) => {
    beforeEach(() => {
      document.documentElement.setAttribute('data-bs-theme', theme)
    })
    afterEach(() => {
      cleanup()
      vi.restoreAllMocks()
      document.documentElement.removeAttribute('data-bs-theme')
    })
    body()
  })
}

themed('clipboard', () => {
  test('renders a button with its label and a hidden status for the copied word', async () => {
    const { root } = await renderClipboard()
    await loaded(root)
    const control = button(root)
    expect(control.type).toBe('button')
    expect(control.className).toBe('btn')
    expect(part(root, '.clipboard-label').textContent).toBe('Copy')
    const feedback = part(root, '.clipboard-feedback')
    expect(feedback.textContent).toBe('Copied')
    expect(feedback.hidden).toBe(true)
    expect(feedback.getAttribute('role')).toBe('status')
    expectClassContract(root)
    await expectNoAxeViolations(root)
  })

  test('a click copies its text and shows the copied word until the delay ends', async () => {
    const write = stubWrite()
    const { root, events } = await renderClipboard({ delay: 200 })
    await loaded(root)
    const control = button(root)
    await userEvent.click(control)
    await expect.poll(() => events).toEqual(['copied'])
    expect(write).toHaveBeenCalledExactlyOnceWith('npm install tabler-vue')
    expect(control.classList.contains('copied')).toBe(true)
    expect(part(root, '.clipboard-label').hidden).toBe(true)
    expect(part(root, '.clipboard-feedback').hidden).toBe(false)
    expectClassContract(root)
    await expectNoAxeViolations(root)
    await expect.poll(() => control.classList.contains('copied'), { timeout: 2000 }).toBe(false)
    expect(part(root, '.clipboard-label').hidden).toBe(false)
    expect(part(root, '.clipboard-feedback').hidden).toBe(true)
  })

  test('Enter copies from the keyboard', async () => {
    const write = stubWrite()
    const { root, events } = await renderClipboard()
    await loaded(root)
    button(root).focus()
    await userEvent.keyboard('{Enter}')
    await expect.poll(() => events).toEqual(['copied'])
    expect(write).toHaveBeenCalledOnce()
  })

  test('a refused copy emits copy-error and shows no copied state', async () => {
    stubWrite('reject')
    const { root, events } = await renderClipboard()
    await loaded(root)
    await userEvent.click(button(root))
    await expect.poll(() => events).toEqual(['copy-error'])
    expect(button(root).classList.contains('copied')).toBe(false)
    expect(part(root, '.clipboard-feedback').hidden).toBe(true)
  })

  test('an empty text emits copy-error without writing', async () => {
    const write = stubWrite()
    const { root, events } = await renderClipboard({ text: '' })
    await loaded(root)
    await userEvent.click(button(root))
    await expect.poll(() => events).toEqual(['copy-error'])
    expect(write).not.toHaveBeenCalled()
  })

  test('a new text ends the copied state and is the one copied next', async () => {
    const write = stubWrite()
    const { root, text, events } = await renderClipboard()
    await loaded(root)
    await userEvent.click(button(root))
    await expect.poll(() => events).toEqual(['copied'])
    text.value = 'pnpm add tabler-vue'
    await nextTick()
    expect(button(root).classList.contains('copied')).toBe(false)
    expect(part(root, '.clipboard-label').hidden).toBe(false)
    expect(part(root, '.clipboard-feedback').hidden).toBe(true)
    await userEvent.click(button(root))
    await expect.poll(() => write.mock.calls.length).toBe(2)
    expect(write).toHaveBeenLastCalledWith('pnpm add tabler-vue')
  })

  test('a copy still pending when the widget goes away leaves no unhandled rejection', async () => {
    const unhandled = vi.fn()
    window.addEventListener('unhandledrejection', unhandled)
    try {
      for (const ending of ['unmount', 'new text'] as const) {
        let finish!: () => void
        vi.spyOn(navigator.clipboard, 'writeText').mockImplementation(
          () =>
            new Promise<void>((resolve) => {
              finish = resolve
            }),
        )
        const { screen, root, text, events } = await renderClipboard()
        await loaded(root)
        await userEvent.click(button(root))
        if (ending === 'unmount') await screen.unmount()
        else {
          text.value = 'pnpm add tabler-vue'
          await nextTick()
        }
        finish()
        await new Promise((resolve) => setTimeout(resolve, 50))
        expect(unhandled, ending).not.toHaveBeenCalled()
        expect(events, ending).toEqual([])
        if (ending === 'new text') {
          expect(button(root).classList.contains('copied')).toBe(false)
          expect(part(root, '.clipboard-label').hidden).toBe(false)
        }
        cleanup()
        vi.restoreAllMocks()
      }
    } finally {
      window.removeEventListener('unhandledrejection', unhandled)
    }
  })

  test('a new delay while the copied word shows also ends the copied state', async () => {
    stubWrite()
    const delay = shallowRef(10_000)
    const events: string[] = []
    const screen = await render({
      render: () => h(TClipboard, { text: 'x', delay: delay.value, onCopied: () => events.push('copied') }),
    })
    const root = screen.container
    await loaded(root)
    await userEvent.click(button(root))
    await expect.poll(() => events).toEqual(['copied'])
    delay.value = 5000
    await nextTick()
    expect(button(root).classList.contains('copied')).toBe(false)
    expect(part(root, '.clipboard-label').hidden).toBe(false)
    expect(part(root, '.clipboard-feedback').hidden).toBe(true)
  })

  test('an empty text copies nothing even when a target attribute falls through', async () => {
    const write = stubWrite()
    const source = document.createElement('input')
    source.id = 'clipboard-source'
    source.value = 'not this'
    document.body.append(source)
    try {
      const { root, events } = await renderClipboard({ text: '', 'data-bs-target': '#clipboard-source' })
      await loaded(root)
      await userEvent.click(button(root))
      await expect.poll(() => events).toEqual(['copy-error'])
      expect(write).not.toHaveBeenCalled()
    } finally {
      source.remove()
    }
  })

  test('the label and copied slots replace the words', async () => {
    const { root } = await renderClipboard(
      {},
      { default: () => 'Copy command', copied: () => 'Command copied' },
    )
    expect(part(root, '.clipboard-label').textContent).toBe('Copy command')
    expect(part(root, '.clipboard-feedback').textContent).toBe('Command copied')
  })

  test('the locale supplies the default words', async () => {
    const screen = await render(
      defineComponent({
        setup() {
          provideTablerVue({ locale: { copy: 'Copier', copied: 'Copié' } })
          return () => h(TClipboard, { text: 'x' })
        },
      }),
    )
    expect(part(screen.container, '.clipboard-label').textContent).toBe('Copier')
    expect(part(screen.container, '.clipboard-feedback').textContent).toBe('Copié')
  })

  test('color, variant and size use the button classes, and unknown values add none', async () => {
    const { root } = await renderClipboard({ color: 'primary', variant: 'outline', size: 'sm' })
    expect(button(root).className).toBe('btn btn-outline-primary btn-sm')
    expectClassContract(root)
    cleanup()
    const solid = await renderClipboard({ color: 'success' })
    expect(button(solid.root).className).toBe('btn btn-success')
    cleanup()
    const unknown = await renderClipboard({ color: 'toString', variant: 'constructor', size: 'valueOf' })
    expect(button(unknown.root).className).toBe('btn')
  })

  test('unmounting during the copied state releases the widget and leaves nothing behind', async () => {
    stubWrite()
    const before = bodyChildren()
    const { screen, root, events } = await renderClipboard({ delay: 50 })
    const Clipboard = await loaded(root)
    const control = button(root)
    await userEvent.click(control)
    await expect.poll(() => events).toEqual(['copied'])
    await screen.unmount()
    expectWidgetReleased(Clipboard, control, before, root)
  })

  test('a widget that fails to start emits load-error', async () => {
    const Clipboard = await loadClipboard()
    const reason = new Error('create failed')
    vi.spyOn(Clipboard, 'getOrCreateInstance').mockImplementationOnce(() => {
      throw reason
    })
    const errors: unknown[] = []
    await renderClipboard({ 'onLoad-error': (error: unknown) => errors.push(error) })
    await expect.poll(() => errors).toEqual([reason])
  })
})
