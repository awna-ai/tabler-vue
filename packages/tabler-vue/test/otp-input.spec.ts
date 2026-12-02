import { userEvent } from 'vitest/browser'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { cleanup, render } from 'vitest-browser-vue'
import { h, nextTick, shallowRef } from 'vue'
import { TFormField, TOtpInput } from '../src/index'
import { loadOtpInput } from '../src/widgets/otp-input'
import { expectNoAxeViolations } from './support/axe'
import { expectClassContract } from './support/class-contract'
import { bodyChildren, expectWidgetReleased } from './support/widget-lifecycle'

function part(root: ParentNode, selector: string): HTMLElement {
  const found = root.querySelector<HTMLElement>(selector)
  if (!found) throw new Error(`Missing ${selector}`)
  return found
}
function inputIn(root: ParentNode, selector: string): HTMLInputElement {
  const found = part(root, selector)
  if (!(found instanceof HTMLInputElement)) throw new Error(`${selector} is not an input`)
  return found
}
const otp = (root: ParentNode) => part(root, '.otp')
const input = (root: ParentNode) => inputIn(root, '.otp input')
const cells = (root: ParentNode) => [...root.querySelectorAll<HTMLElement>('.otp-slot')]
const cellText = (root: ParentNode) => cells(root).map((cell) => cell.textContent)

async function loaded(root: ParentNode) {
  const OtpInput = await loadOtpInput()
  await expect.poll(() => OtpInput.getInstance(otp(root))).not.toBeNull()
  return OtpInput
}

async function renderOtp(props: Record<string, unknown> = {}, field: Record<string, unknown> | null = {}) {
  const model = shallowRef<string | undefined>(
    'modelValue' in props ? (props.modelValue as string | undefined) : '',
  )
  const events: [string, unknown][] = []
  const control = () =>
    h(TOtpInput, {
      ...props,
      modelValue: model.value,
      'onUpdate:modelValue': (value: string | undefined) => {
        model.value = value
        events.push(['update', value])
      },
      onComplete: (value: string) => events.push(['complete', value]),
    })
  const screen = await render({
    render: () => (field === null ? control() : h(TFormField, { label: 'Code', ...field }, control)),
  })
  return { screen, model, events, root: screen.container }
}

function paste(target: HTMLInputElement, text: string): void {
  const data = new DataTransfer()
  data.setData('text', text)
  target.dispatchEvent(new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true }))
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

// The specs focus the input rather than click it: a click puts the caret in the cell under the pointer, while focus
// puts it in the first empty cell, as a Tab does.
themed('otp input', () => {
  test('renders one labelled text input that Tabler draws as six cells', async () => {
    const { root } = await renderOtp()
    await loaded(root)
    const field = input(root)
    expect(otp(root).className).toBe('otp otp-rendered')
    expect(field.type).toBe('text')
    expect(field.className).toBe('otp-input')
    expect(field.getAttribute('maxlength')).toBe('6')
    expect(field.getAttribute('inputmode')).toBe('numeric')
    expect(field.getAttribute('pattern')).toBe('[0-9]*')
    expect(field.getAttribute('autocomplete')).toBe('one-time-code')
    expect(root.querySelector('label')?.htmlFor).toBe(field.id)
    expect(cells(root)).toHaveLength(6)
    expect(part(root, '.otp-slots').getAttribute('aria-hidden')).toBe('true')
    expectClassContract(root)
    await expectNoAxeViolations(root)
  })

  test('typing fills the cells one by one, takes only digits, and the model follows', async () => {
    const { root, model, events } = await renderOtp()
    await loaded(root)
    input(root).focus()
    await userEvent.keyboard('12a3')
    expect(model.value).toBe('123')
    expect(cellText(root)).toEqual(['1', '2', '3', '', '', ''])
    expect(cells(root).map((cell) => cell.classList.contains('otp-slot-filled'))).toEqual([
      true,
      true,
      true,
      false,
      false,
      false,
    ])
    expect(part(root, '.otp-slot-active')).toBe(cells(root)[3])
    expect(events.filter(([kind]) => kind === 'complete')).toEqual([])
    expectClassContract(root)
    await expectNoAxeViolations(root)
  })

  test('Backspace clears the cell before the caret, and the arrow keys move between cells', async () => {
    const { root, model } = await renderOtp({ modelValue: '1234' })
    await loaded(root)
    input(root).focus()
    await userEvent.keyboard('{Backspace}')
    expect(model.value).toBe('123')
    expect(cellText(root)).toEqual(['1', '2', '3', '', '', ''])
    await userEvent.keyboard('{ArrowLeft}{ArrowLeft}')
    await expect.poll(() => cells(root).indexOf(part(root, '.otp-slot-active'))).toBe(1)
    await userEvent.keyboard('9')
    expect(model.value).toBe('193')
  })

  test('a paste fills the cells from the caret and drops what the type does not take', async () => {
    const { root, model, events } = await renderOtp()
    await loaded(root)
    input(root).focus()
    paste(input(root), '12-34 56')
    await nextTick()
    expect(model.value).toBe('123456')
    expect(cellText(root)).toEqual(['1', '2', '3', '4', '5', '6'])
    expect(events.filter(([kind]) => kind === 'complete')).toEqual([['complete', '123456']])
  })

  test('complete fires once when the code becomes full, and again only after it was not full', async () => {
    const { root, events } = await renderOtp({ length: 3 })
    await loaded(root)
    input(root).focus()
    await userEvent.keyboard('123')
    await userEvent.keyboard('{ArrowLeft}4')
    await userEvent.keyboard('{Backspace}5')
    expect(events.filter(([kind]) => kind === 'complete')).toEqual([
      ['complete', '123'],
      ['complete', '125'],
    ])
  })

  test('a model set by the parent is drawn, and characters the type does not take are dropped from it', async () => {
    const { root, model } = await renderOtp()
    await loaded(root)
    model.value = '42'
    await expect.poll(() => cellText(root)).toEqual(['4', '2', '', '', '', ''])
    model.value = '4x2'
    await expect.poll(() => model.value).toBe('42')
    expect(input(root).value).toBe('42')
  })

  test('a model given before the widget starts is drawn and cleaned once it starts', async () => {
    const { root, model } = await renderOtp({ modelValue: '1a2' })
    await loaded(root)
    await expect.poll(() => model.value).toBe('12')
    expect(cellText(root)).toEqual(['1', '2', '', '', '', ''])
  })

  test('length, groups, separator, mask and type shape the cells', async () => {
    const { root, model } = await renderOtp({
      groups: [3, 3],
      separator: '-',
      mask: true,
      type: 'alphanumeric',
    })
    await loaded(root)
    expect(cells(root)).toHaveLength(6)
    expect([...root.querySelectorAll('.otp-separator')].map((el) => el.textContent)).toEqual(['-'])
    expect(input(root).getAttribute('inputmode')).toBe('text')
    input(root).focus()
    await userEvent.keyboard('a1')
    expect(model.value).toBe('a1')
    expect(cellText(root)).toEqual(['•', '•', '', '', '', ''])
    cleanup()
    const four = await renderOtp({ length: 4, type: 'alpha' })
    await loaded(four.root)
    expect(cells(four.root)).toHaveLength(4)
    expect(input(four.root).getAttribute('pattern')).toBe('[A-Za-z]*')
    expectClassContract(four.root)
  })

  test('a length outside 1 to 32 falls back as Tabler does', async () => {
    for (const [length, count] of [
      [0, 6],
      [2.5, 6],
      [40, 32],
    ] as const) {
      const { root } = await renderOtp({ length })
      await loaded(root)
      expect(cells(root), String(length)).toHaveLength(count)
      expect(input(root).getAttribute('maxlength'), String(length)).toBe(String(count))
      cleanup()
    }
  })

  test('size and connected use Tabler classes, and an unknown size adds none', async () => {
    const { root } = await renderOtp({ size: 'lg', connected: true })
    await loaded(root)
    expect(otp(root).className).toBe('otp otp-lg otp-connected otp-rendered')
    expectClassContract(root)
    cleanup()
    const unknown = await renderOtp({ size: 'toString' })
    await loaded(unknown.root)
    expect(otp(unknown.root).className).toBe('otp otp-rendered')
  })

  test('invalid and valid mark the cells, a field passes its state, id, description and required', async () => {
    const own = await renderOtp({ invalid: true }, { hint: 'Sent by text' })
    await loaded(own.root)
    expect(otp(own.root).classList.contains('is-invalid')).toBe(true)
    expect(input(own.root).getAttribute('aria-invalid')).toBe('true')
    cleanup()
    const { root } = await renderOtp({}, { invalid: true, feedback: 'Wrong code', hint: 'Sent by text' })
    await loaded(root)
    const field = input(root)
    expect(otp(root).classList.contains('is-invalid')).toBe(true)
    expect(field.getAttribute('aria-invalid')).toBe('true')
    const described = field.getAttribute('aria-describedby')?.split(' ') ?? []
    expect(described.map((id) => document.getElementById(id)?.textContent)).toEqual([
      'Wrong code',
      'Sent by text',
    ])
    expectClassContract(root)
    // A field's feedback in the light theme is Tabler's danger colour, short of 4.5:1, as in the other form specs.
    await expectNoAxeViolations(
      root,
      document.documentElement.getAttribute('data-bs-theme') === 'light'
        ? { rules: { 'color-contrast': { enabled: false } } }
        : {},
    )
    cleanup()
    const valid = await renderOtp({}, { valid: true, required: true })
    await loaded(valid.root)
    expect(otp(valid.root).classList.contains('is-valid')).toBe(true)
    expect(input(valid.root).required).toBe(true)
    expect(input(valid.root).hasAttribute('aria-invalid')).toBe(false)
  })

  test('a re-render keeps Tabler drawing the cells', async () => {
    const invalid = shallowRef(false)
    const screen = await render({
      render: () => h(TFormField, { label: 'Code' }, () => h(TOtpInput, { invalid: invalid.value })),
    })
    const root = screen.container
    await loaded(root)
    invalid.value = true
    await nextTick()
    expect(otp(root).className).toBe('otp is-invalid otp-rendered')
    expect(cells(root)).toHaveLength(6)
  })

  test('disabled and readonly reach the input', async () => {
    const { root } = await renderOtp({ disabled: true })
    await loaded(root)
    expect(input(root).disabled).toBe(true)
    expectClassContract(root)
    await expectNoAxeViolations(root)
    cleanup()
    const readonly = await renderOtp({ readonly: true, modelValue: '12' })
    await loaded(readonly.root)
    paste(input(readonly.root), '99')
    expect(readonly.model.value).toBe('12')
  })

  test('class and style go on the cells, other attributes on the input', async () => {
    const { root } = await renderOtp(
      { class: 'mb-2', style: 'max-width: 20rem', 'aria-label': 'Sign-in code', name: 'code' },
      null,
    )
    await loaded(root)
    expect(otp(root).classList.contains('mb-2')).toBe(true)
    expect(otp(root).style.maxWidth).toBe('20rem')
    expect(input(root).getAttribute('aria-label')).toBe('Sign-in code')
    expect(input(root).name).toBe('code')
    expect(input(root).className).toBe('otp-input')
    await expectNoAxeViolations(root)
  })

  test('a new length redraws the cells in one set, keeping the code', async () => {
    const length = shallowRef(6)
    const model = shallowRef<string | undefined>('123')
    const screen = await render({
      render: () =>
        h(TFormField, { label: 'Code' }, () =>
          h(TOtpInput, {
            length: length.value,
            modelValue: model.value,
            'onUpdate:modelValue': (value: string | undefined) => (model.value = value),
          }),
        ),
    })
    const root = screen.container
    const OtpInput = await loaded(root)
    const first = OtpInput.getInstance(otp(root))
    length.value = 4
    await expect.poll(() => OtpInput.getInstance(otp(root))).not.toBe(first)
    expect(root.querySelectorAll('.otp-slots')).toHaveLength(1)
    expect(cellText(root)).toEqual(['1', '2', '3', ''])
  })

  test('unmounting releases the widget and leaves nothing behind', async () => {
    const before = bodyChildren()
    const { screen, root } = await renderOtp({ modelValue: '12' })
    const OtpInput = await loaded(root)
    const element = otp(root)
    await screen.unmount()
    expectWidgetReleased(OtpInput, element, before, root)
    expect(element.querySelector('.otp-slots')).toBeNull()
  })

  test('a widget that fails to start emits load-error', async () => {
    const OtpInput = await loadOtpInput()
    const reason = new Error('create failed')
    vi.spyOn(OtpInput, 'getOrCreateInstance').mockImplementationOnce(() => {
      throw reason
    })
    const errors: unknown[] = []
    const { root, model } = await renderOtp({ 'onLoad-error': (error: unknown) => errors.push(error) })
    await expect.poll(() => errors).toEqual([reason])
    // The field still works as a plain input, and the model follows it.
    expect(otp(root).classList.contains('otp-rendered')).toBe(false)
    input(root).focus()
    await userEvent.keyboard('12')
    expect(model.value).toBe('12')
  })

  test('a new length and a new model in the same tick keep the new model', async () => {
    const length = shallowRef(6)
    const model = shallowRef<string | undefined>('123456')
    const updates: (string | undefined)[] = []
    const screen = await render({
      render: () =>
        h(TFormField, { label: 'Code' }, () =>
          h(TOtpInput, {
            length: length.value,
            modelValue: model.value,
            'onUpdate:modelValue': (value: string | undefined) => {
              updates.push(value)
              model.value = value
            },
          }),
        ),
    })
    const root = screen.container
    const OtpInput = await loaded(root)
    const first = OtpInput.getInstance(otp(root))
    length.value = 8
    model.value = ''
    await expect.poll(() => OtpInput.getInstance(otp(root))).not.toBe(first)
    await nextTick()
    expect(model.value).toBe('')
    expect(input(root).value).toBe('')
    expect(cells(root)).toHaveLength(8)
    expect(updates).toEqual([])
  })

  test('without a running widget, a composition still updates the model only when it ends', async () => {
    const OtpInput = await loadOtpInput()
    vi.spyOn(OtpInput, 'getOrCreateInstance').mockImplementationOnce(() => {
      throw new Error('create failed')
    })
    const errors: unknown[] = []
    const { root, model } = await renderOtp({ 'onLoad-error': (error: unknown) => errors.push(error) })
    await expect.poll(() => errors).toHaveLength(1)
    const field = input(root)
    field.focus()
    field.dispatchEvent(new CompositionEvent('compositionstart', { bubbles: true }))
    field.value = '12'
    field.dispatchEvent(new InputEvent('input', { bubbles: true, isComposing: true }))
    await nextTick()
    expect(model.value).toBe('')
    field.dispatchEvent(new CompositionEvent('compositionend', { bubbles: true, data: '12' }))
    await nextTick()
    expect(model.value).toBe('12')
  })

  test('a composition updates the model only when it ends', async () => {
    const { root, model } = await renderOtp({ type: 'alpha' })
    await loaded(root)
    const field = input(root)
    field.focus()
    field.dispatchEvent(new CompositionEvent('compositionstart', { bubbles: true }))
    field.value = 'ab'
    field.dispatchEvent(new InputEvent('input', { bubbles: true, isComposing: true }))
    await nextTick()
    expect(model.value).toBe('')
    field.dispatchEvent(new CompositionEvent('compositionend', { bubbles: true, data: 'ab' }))
    await nextTick()
    expect(model.value).toBe('ab')
  })

  test('Tabler data attributes passed through are dropped from the input', async () => {
    const { screen, root } = await renderOtp(
      {
        'data-bs-toggle': 'otp',
        'data-tblr-length': '3',
        // Vue's `^` prefix forces an attribute (a `.attr` binding).
        '^data-tblr-toggle': 'otp',
        type: 'password',
        inputmode: 'none',
      },
      null,
    )
    const OtpInput = await loaded(root)
    const field = input(root)
    expect(field.hasAttribute('data-bs-toggle')).toBe(false)
    expect(field.hasAttribute('data-tblr-length')).toBe(false)
    expect(field.hasAttribute('data-tblr-toggle')).toBe(false)
    expect(field.type).toBe('text')
    expect(field.getAttribute('inputmode')).toBe('numeric')
    expect(OtpInput.getInstance(field)).toBeNull()
    await screen.unmount()
  })
})
