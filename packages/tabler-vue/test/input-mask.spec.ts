import { userEvent } from 'vitest/browser'
import { afterEach, beforeAll, beforeEach, describe, expect, test, vi } from 'vitest'
import { cleanup, render } from 'vitest-browser-vue'
import { h, nextTick, ref, shallowRef, withDirectives } from 'vue'
import { TFormField, TInput, vInputMask, type InputMaskValue } from '../src/index'
import { loadInputMask } from '../src/widgets/input-mask'
import { expectNoAxeViolations } from './support/axe'
import { expectClassContract } from './support/class-contract'
import { bodyChildren, expectWidgetReleased } from './support/widget-lifecycle'

const phone = '(000) 000-0000'

type IMaskFunction = typeof import('imask').default
let RealIMask: IMaskFunction
const host = window as Window & { IMask?: unknown }

function input(root: ParentNode): HTMLInputElement {
  const found = root.querySelector('input')
  if (!found) throw new Error('Missing input')
  return found
}

async function renderMask({
  initial = '',
  mask = phone,
  attrs = {},
}: { initial?: string; mask?: InputMaskValue; attrs?: Record<string, string> } = {}) {
  const text = ref(initial)
  const binding = shallowRef<InputMaskValue>(mask)
  const errors: unknown[] = []
  const screen = await render({
    render: () =>
      withDirectives(
        h('input', {
          class: 'form-control',
          'aria-label': 'Phone',
          ...attrs,
          value: text.value,
          onInput: (event: Event) => {
            text.value = (event.target as HTMLInputElement).value
          },
          onLoadError: (event: CustomEvent) => errors.push(event.detail),
        }),
        [[vInputMask, binding.value]],
      ),
  })
  return { screen, text, binding, errors, root: screen.container }
}

async function started(root: ParentNode) {
  const InputMask = await loadInputMask()
  await expect.poll(() => InputMask.getInstance(input(root))).not.toBeNull()
  return InputMask
}

function themed(name: string, body: () => void): void {
  describe.each(['light', 'dark'])(`%s ${name}`, (theme) => {
    beforeAll(async () => {
      RealIMask = (await import('imask')).default
    })
    beforeEach(() => {
      document.documentElement.setAttribute('data-bs-theme', theme)
    })
    afterEach(() => {
      cleanup()
      vi.restoreAllMocks()
      document.documentElement.removeAttribute('data-bs-theme')
      host.IMask = RealIMask
    })
    body()
  })
}

// Runs first in the file, before anything has imported IMask or Tabler's chunk: the chunk's page scan, and IMask's own
// write to `window.IMask`, happen only on that first load.
describe('the first load', () => {
  afterEach(async () => {
    cleanup()
    host.IMask = (await import('imask')).default
  })

  test("keeps a page's own IMask, and the page scan never starts a mask on the directive's field", async () => {
    const calls: unknown[] = []
    const control = {
      value: '',
      displayValue: '',
      on: () => control,
      off: () => control,
      destroy: () => undefined,
    }
    function PageIMask(_element: HTMLElement, options: Record<string, unknown>) {
      calls.push(options.mask)
      return control
    }
    PageIMask.InputMask = function InputMask() {}
    host.IMask = PageIMask
    // The attribute changes once after mount, before the chunk has loaded, so Vue's patch puts it back.
    const attr = ref('0')
    const screen = await render({
      render: () =>
        withDirectives(
          h('input', {
            'aria-label': 'Phone',
            'data-mask': attr.value,
            'data-mask-visible': 'true',
            value: '5551234567',
          }),
          [[vInputMask, phone]],
        ),
    })
    const root = screen.container
    attr.value = '00'
    await nextTick()
    await started(root)
    expect(host.IMask).toBe(PageIMask)
    expect(calls).toEqual([phone])
    expect(input(root).hasAttribute('data-mask')).toBe(false)
    expect(input(root).hasAttribute('data-mask-visible')).toBe(false)
    expect(input(root).value).toBe('5551234567')
  })
})

themed('input mask', () => {
  test('formats what is typed into the pattern, and v-model holds the value the field shows', async () => {
    const { root, text } = await renderMask()
    await started(root)
    const field = input(root)
    field.focus()
    await userEvent.keyboard('5551234567')
    expect(field.value).toBe('(555) 123-4567')
    expect(text.value).toBe('(555) 123-4567')
    await userEvent.keyboard('9')
    expect(field.value).toBe('(555) 123-4567')
    expect(text.value).toBe('(555) 123-4567')
    await userEvent.keyboard('{Backspace}{Backspace}')
    expect(text.value).toBe(field.value)
    expect(field.value).toBe('(555) 123-45')
    expectClassContract(root)
    await expectNoAxeViolations(root)
  })

  test('each input event carries the value the field shows, with no render between', async () => {
    // The listener reads the field but the render reads nothing, so no update step can repair a stale value.
    const seen: string[] = []
    const screen = await render({
      render: () =>
        withDirectives(
          h('input', {
            class: 'form-control',
            'aria-label': 'Phone',
            onInput: (event: Event) => seen.push((event.target as HTMLInputElement).value),
          }),
          [[vInputMask, phone]],
        ),
    })
    const root = screen.container
    await started(root)
    const field = input(root)
    field.focus()
    for (const key of ['5', '5', '5', '1', '2', '3', '4', '5', '6', '7', '9']) {
      await userEvent.keyboard(key)
      expect(seen.at(-1)).toBe(field.value)
    }
    expect(field.value).toBe('(555) 123-4567')
  })

  test('an edit inside the value keeps the caret where it was, with v-model bound', async () => {
    const { root, text } = await renderMask()
    await started(root)
    const field = input(root)
    field.focus()
    await userEvent.keyboard('5551234567')
    await userEvent.keyboard('{ArrowLeft}{ArrowLeft}{ArrowLeft}{ArrowLeft}{ArrowLeft}{Backspace}')
    expect(field.value).toBe('(555) 124-567')
    expect(text.value).toBe('(555) 124-567')
    expect([field.selectionStart, field.selectionEnd]).toEqual([8, 8])
  })

  test('a mask that rewrites the value on commit can be typed into, and its commit on blur reaches v-model', async () => {
    const { root, text } = await renderMask({
      mask: { mask: Number, scale: 2, padFractionalZeros: true, radix: '.' },
    })
    await started(root)
    const field = input(root)
    field.focus()
    await userEvent.keyboard('50')
    expect(field.value).toBe('50')
    expect(text.value).toBe('50')
    field.blur()
    await nextTick()
    expect(field.value).toBe('50.00')
    expect(text.value).toBe('50.00')
  })

  test('undo reaches v-model', async () => {
    const { root, text } = await renderMask()
    await started(root)
    const field = input(root)
    field.focus()
    await userEvent.keyboard('555')
    expect(text.value).toBe('(555')
    await userEvent.keyboard('{Control>}z{/Control}')
    expect(field.value).toBe('(55')
    expect(text.value).toBe('(55')
  })

  test("the end of an IME composition is formatted and reaches TInput's v-model", async () => {
    const model = ref<string | undefined>('')
    const screen = await render({
      render: () =>
        h(TFormField, { label: 'Phone' }, () =>
          withDirectives(
            h(TInput, {
              modelValue: model.value,
              'onUpdate:modelValue': (next: string | undefined) => {
                model.value = next
              },
            }),
            [[vInputMask, phone]],
          ),
        ),
    })
    const root = screen.container
    await started(root)
    const field = input(root)
    field.focus()
    field.dispatchEvent(new CompositionEvent('compositionstart', { bubbles: true }))
    field.value = '555'
    field.dispatchEvent(new InputEvent('input', { bubbles: true, isComposing: true }))
    expect(model.value).toBe('')
    field.dispatchEvent(new CompositionEvent('compositionend', { bubbles: true, data: '555' }))
    expect(field.value).toBe('(555')
    expect(model.value).toBe('(555')
  })

  // The type rejects it under `exactOptionalPropertyTypes`; a caller compiled without that option can still pass it.
  test('an unset lazy option is left out, not passed to Tabler as undefined', async () => {
    const { root, errors, text } = await renderMask({
      mask: { mask: phone, lazy: undefined } as unknown as InputMaskValue,
    })
    await started(root)
    expect(errors).toEqual([])
    input(root).focus()
    await userEvent.keyboard('55')
    expect(text.value).toBe('(55')
  })

  test('a letter is refused where the pattern wants a digit', async () => {
    const { root, text } = await renderMask()
    await started(root)
    input(root).focus()
    await userEvent.keyboard('a5b5')
    expect(input(root).value).toBe('(55')
    expect(text.value).toBe('(55')
  })

  test('a value set by the app, not typed, is formatted on the next render and reaches v-model', async () => {
    const { root, text } = await renderMask()
    await started(root)
    text.value = '5551234567'
    await nextTick()
    expect(input(root).value).toBe('(555) 123-4567')
    expect(text.value).toBe('(555) 123-4567')
    await nextTick()
    expect(input(root).value).toBe('(555) 123-4567')
  })

  test('formats the value it mounts with and tells v-model', async () => {
    const { root, text } = await renderMask({ initial: '5551234567' })
    await started(root)
    expect(input(root).value).toBe('(555) 123-4567')
    expect(text.value).toBe('(555) 123-4567')
  })

  test('lazy: false shows the pattern before anything is typed', async () => {
    const { root, text } = await renderMask({ mask: { mask: phone, lazy: false } })
    await started(root)
    expect(input(root).value).toBe('(___) ___-____')
    expect(text.value).toBe('(___) ___-____')
    input(root).focus()
    await userEvent.keyboard('555')
    expect(text.value).toBe('(555) ___-____')
  })

  test("the binding is the only source of options: the field's data-mask and data-bs-* are not read", async () => {
    const { root, text } = await renderMask({
      attrs: {
        'data-mask': '0',
        'data-mask-visible': 'true',
        'data-bs-lazy': 'false',
        'data-bs-mask': '0',
        'data-bs-config': '{"mask":"0","lazy":false}',
        'data-tblr-mask': '0',
      },
    })
    await started(root)
    expect(input(root).value).toBe('')
    expect(input(root).hasAttribute('data-mask')).toBe(false)
    expect(input(root).hasAttribute('data-mask-visible')).toBe(false)
    input(root).focus()
    await userEvent.keyboard('5551234567')
    expect(text.value).toBe('(555) 123-4567')
  })

  test('false leaves the input alone; a pattern starts it; false again leaves what is typed unformatted', async () => {
    const { root, binding, text } = await renderMask({ mask: false, attrs: { 'data-mask': '0' } })
    const InputMask = await loadInputMask()
    await new Promise((resolve) => setTimeout(resolve, 20))
    const field = input(root)
    expect(InputMask.getInstance(field)).toBeNull()
    expect(field.hasAttribute('data-mask')).toBe(false)
    field.focus()
    await userEvent.keyboard('55')
    expect(text.value).toBe('55')
    binding.value = phone
    await nextTick()
    expect(InputMask.getInstance(field)).not.toBeNull()
    expect(text.value).toBe('(55')
    binding.value = ''
    await nextTick()
    expect(InputMask.getInstance(field)).toBeNull()
    await userEvent.keyboard('ab')
    expect(text.value).toBe('(55ab')
  })

  test('a changed pattern recreates the mask; an equal one keeps it', async () => {
    const { root, binding, text } = await renderMask({ mask: { mask: '00-00' } })
    const InputMask = await started(root)
    const first = InputMask.getInstance(input(root))
    binding.value = { mask: '00-00' }
    await nextTick()
    expect(InputMask.getInstance(input(root))).toBe(first)
    binding.value = { mask: '0.0.0' }
    await nextTick()
    expect(InputMask.getInstance(input(root))).not.toBe(first)
    input(root).focus()
    await userEvent.keyboard('123')
    expect(text.value).toBe('1.2.3')
  })

  test('works on TInput inside a form field, through its v-model', async () => {
    const model = ref<string | undefined>('')
    const screen = await render({
      render: () =>
        h(TFormField, { label: 'Phone' }, () =>
          withDirectives(
            h(TInput, {
              modelValue: model.value,
              'onUpdate:modelValue': (next: string | undefined) => {
                model.value = next
              },
            }),
            [[vInputMask, phone]],
          ),
        ),
    })
    const root = screen.container
    await started(root)
    input(root).focus()
    await userEvent.keyboard('5551234567')
    expect(input(root).value).toBe('(555) 123-4567')
    expect(model.value).toBe('(555) 123-4567')
    model.value = '1112223333'
    await nextTick()
    expect(input(root).value).toBe('(111) 222-3333')
    expect(model.value).toBe('(111) 222-3333')
    expectClassContract(root)
    await expectNoAxeViolations(root)
  })

  test("a page's own IMask is kept and used", async () => {
    const calls: unknown[] = []
    function PageIMask(element: HTMLElement, options: Record<string, unknown>) {
      calls.push(options.mask)
      return RealIMask(element, options as Parameters<typeof RealIMask>[1])
    }
    PageIMask.InputMask = RealIMask.InputMask
    const host = window as Window & { IMask?: unknown }
    host.IMask = PageIMask
    const { root } = await renderMask()
    await started(root)
    expect(host.IMask).toBe(PageIMask)
    expect(calls).toEqual([phone])
  })

  test('anything else under window.IMask is replaced with IMask', async () => {
    const host = window as Window & { IMask?: unknown }
    host.IMask = document.createElement('div')
    const { root, text } = await renderMask()
    await started(root)
    expect(host.IMask).toBe(RealIMask)
    input(root).focus()
    await userEvent.keyboard('55')
    expect(text.value).toBe('(55')
  })

  test('unmount leaves no instance, no stray element and no listener on the field', async () => {
    const before = bodyChildren()
    const { screen, root } = await renderMask()
    const InputMask = await started(root)
    const field = input(root)
    await screen.unmount()
    expectWidgetReleased(InputMask, field, before, screen.container)
    // IMask's own listeners left with it: an input event on the detached field is not formatted.
    field.value = '5551234567'
    field.dispatchEvent(new Event('input', { bubbles: true }))
    expect(field.value).toBe('5551234567')
  })

  test('a widget that fails to start dispatches load-error and leaves a plain input', async () => {
    const InputMask = await loadInputMask()
    const reason = new Error('create failed')
    vi.spyOn(InputMask, 'getOrCreateInstance').mockImplementationOnce(() => {
      throw reason
    })
    const { root, errors, text } = await renderMask()
    await expect.poll(() => errors).toEqual([reason])
    expect(InputMask.getInstance(input(root))).toBeNull()
    input(root).focus()
    await userEvent.keyboard('55')
    expect(text.value).toBe('55')
  })
})
