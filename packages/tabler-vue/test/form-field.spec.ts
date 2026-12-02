import { userEvent } from 'vitest/browser'
import { afterEach, beforeEach, describe, expect, test } from 'vitest'
import { cleanup, render } from 'vitest-browser-vue'
import { h, nextTick, ref, type VNode } from 'vue'
import { TFormField, TInput, TTextarea } from '../src/index'
import { expectNoAxeViolations } from './support/axe'
import { expectClassContract } from './support/class-contract'

function element(root: ParentNode, selector: string): HTMLElement {
  const found = root.querySelector<HTMLElement>(selector)
  if (!found) throw new Error(`Missing ${selector}`)
  return found
}
function tag<K extends keyof HTMLElementTagNameMap>(root: ParentNode, name: K): HTMLElementTagNameMap[K] {
  const found = root.querySelector(name)
  if (!found) throw new Error(`Missing ${name}`)
  return found
}
// Tabler's feedback text falls under AA in the light theme (see the docs page); the dark theme keeps every rule on.
const lightContrastOff = { rules: { 'color-contrast': { enabled: false } } }

interface FieldProps {
  label?: string
  hint?: string
  feedback?: string
  invalid?: boolean
  valid?: boolean
  required?: boolean
  controlId?: string
}

// A field around one control, the control bound to a parent ref as `v-model` binds it.
async function renderField(
  field: FieldProps,
  control: 'input' | 'textarea' = 'input',
  controlProps: Record<string, unknown> = {},
  initial: string | undefined = '',
) {
  const model = ref<string | undefined>(initial)
  const updates: (string | undefined)[] = []
  const screen = await render({
    render: () =>
      h(TFormField, field, {
        default: () =>
          h(control === 'input' ? TInput : TTextarea, {
            modelValue: model.value,
            'onUpdate:modelValue': (value: string | undefined) => {
              updates.push(value)
              model.value = value
            },
            ...controlProps,
          }),
      }),
  })
  return { screen, model, updates, root: screen.container }
}

describe.each(['light', 'dark'])('%s form field', (theme) => {
  beforeEach(() => {
    document.documentElement.setAttribute('data-bs-theme', theme)
  })
  afterEach(() => {
    cleanup()
    document.documentElement.removeAttribute('data-bs-theme')
  })

  test('renders Tabler field markup and links the label, hint and control', async () => {
    const { root } = await renderField(
      { label: 'Email', hint: 'We never share it.', required: true },
      'input',
      { type: 'email', placeholder: 'you@example.com' },
    )
    const field = element(root, '.mb-3')
    expect(field.parentElement).toBe(root)
    const label = tag(field, 'label')
    const input = tag(field, 'input')
    const hint = element(field, '.form-text')
    expect([...field.children]).toEqual([label, input, hint])
    expect(label.className).toBe('form-label required')
    expect(label.textContent.trim()).toBe('Email')
    expect(input.id).not.toBe('')
    expect(label.htmlFor).toBe(input.id)
    expect(input.className).toBe('form-control')
    expect(input.type).toBe('email')
    expect(input.placeholder).toBe('you@example.com')
    expect(input.required).toBe(true)
    expect(input.hasAttribute('aria-invalid')).toBe(false)
    expect(hint.id).not.toBe('')
    expect(hint.textContent.trim()).toBe('We never share it.')
    expect(input.getAttribute('aria-describedby')).toBe(hint.id)
    expect(root.querySelector('.form-hint')).toBeNull()
    expectClassContract(root)
    await expectNoAxeViolations(root)
  })

  test('an invalid field shows its feedback, marks the control and describes it by both', async () => {
    const { root } = await renderField({
      label: 'Name',
      hint: 'As on your card.',
      feedback: 'Enter a name.',
      invalid: true,
      valid: true,
    })
    const input = tag(root, 'input')
    const feedback = element(root, '.invalid-feedback')
    const hint = element(root, '.form-text')
    expect(root.querySelector('.valid-feedback')).toBeNull()
    expect(input.className).toBe('form-control is-invalid')
    expect(input.getAttribute('aria-invalid')).toBe('true')
    expect(feedback.className).toBe('invalid-feedback d-block')
    expect(feedback.textContent.trim()).toBe('Enter a name.')
    expect(getComputedStyle(feedback).display).toBe('block')
    expect(input.getAttribute('aria-describedby')).toBe(`${feedback.id} ${hint.id}`)
    // The feedback follows the control, and the hint comes last, as in Tabler's form pages.
    expect([...element(root, '.mb-3').children].map((child) => child.tagName)).toEqual([
      'LABEL',
      'INPUT',
      'DIV',
      'DIV',
    ])
    expectClassContract(root)
    await expectNoAxeViolations(root, theme === 'light' ? lightContrastOff : {})
  })

  test('a valid field shows valid feedback; feedback without a state, and a state without feedback, show none', async () => {
    const valid = await renderField({ label: 'Name', feedback: 'Looks good.', valid: true })
    const input = tag(valid.root, 'input')
    const feedback = element(valid.root, '.valid-feedback')
    expect(feedback.className).toBe('valid-feedback d-block')
    expect(input.className).toBe('form-control is-valid')
    expect(input.hasAttribute('aria-invalid')).toBe(false)
    expect(input.getAttribute('aria-describedby')).toBe(feedback.id)
    expectClassContract(valid.root)
    await expectNoAxeViolations(valid.root, theme === 'light' ? lightContrastOff : {})
    cleanup()

    const quiet = await renderField({ label: 'Name', feedback: 'Enter a name.' })
    expect(quiet.root.querySelector('.invalid-feedback, .valid-feedback')).toBeNull()
    expect(element(quiet.root, 'input').hasAttribute('aria-describedby')).toBe(false)
    cleanup()

    const bare = await renderField({ label: 'Name', invalid: true })
    expect(bare.root.querySelector('.invalid-feedback')).toBeNull()
    expect(element(bare.root, 'input').className).toBe('form-control is-invalid')
    expect(element(bare.root, 'input').hasAttribute('aria-describedby')).toBe(false)
  })

  test('the validation state follows the field props', async () => {
    const state = ref<FieldProps>({ label: 'Name', feedback: 'Enter a name.' })
    const screen = await render({
      render: () => h(TFormField, state.value, { default: () => h(TInput) }),
    })
    const input = () => tag(screen.container, 'input')
    expect(input().className).toBe('form-control')
    state.value = { ...state.value, invalid: true }
    await nextTick()
    expect(input().className).toBe('form-control is-invalid')
    expect(input().getAttribute('aria-describedby')).toBe(element(screen.container, '.invalid-feedback').id)
    state.value = { label: 'Name', feedback: 'Fine.', valid: true }
    await nextTick()
    expect(input().className).toBe('form-control is-valid')
    expect(input().hasAttribute('aria-invalid')).toBe(false)
  })

  test('controlId names the control; two fields get distinct ids', async () => {
    const screen = await render({
      render: () => [
        h(
          TFormField,
          { label: 'First', controlId: 'first-name', hint: 'Given name.' },
          { default: () => h(TInput) },
        ),
        h(TFormField, { label: 'Second' }, { default: () => h(TInput) }),
        h(TFormField, { label: 'Third' }, { default: () => h(TInput) }),
      ],
    })
    const inputs = [...screen.container.querySelectorAll('input')]
    expect(inputs[0]?.id).toBe('first-name')
    expect(element(screen.container, '.form-text').id).toBe('first-name-hint')
    expect(new Set(inputs.map((input) => input.id)).size).toBe(3)
    for (const label of screen.container.querySelectorAll('label')) {
      expect(document.getElementById(label.htmlFor)?.tagName).toBe('INPUT')
    }
  })

  test('the label and default slots get the field context for a native control', async () => {
    const screen = await render({
      render: () =>
        h(
          TFormField,
          { hint: 'Pick one.', feedback: 'Required.', invalid: true, valid: true, required: true },
          {
            label: () => [h('span', 'Plan'), h('em', ' (yearly)')],
            default: (slot: {
              id: string
              describedBy: string | undefined
              invalid: boolean
              valid: boolean
              required: boolean
            }): VNode =>
              h(
                'select',
                {
                  id: slot.id,
                  class: slot.invalid ? 'form-select is-invalid' : 'form-select',
                  'aria-describedby': slot.describedBy,
                  'aria-invalid': slot.invalid ? 'true' : undefined,
                  required: slot.required,
                  'data-valid': String(slot.valid),
                },
                [h('option', { value: '' }, 'None')],
              ),
          },
        ),
    })
    const root = screen.container
    const select = tag(root, 'select')
    const label = tag(root, 'label')
    expect(label.innerHTML).toBe('<span>Plan</span><em> (yearly)</em>')
    expect(label.htmlFor).toBe(select.id)
    expect(select.required).toBe(true)
    expect(select.dataset['valid']).toBe('false')
    expect(select.getAttribute('aria-describedby')).toBe(
      `${element(root, '.invalid-feedback').id} ${element(root, '.form-text').id}`,
    )
    expectClassContract(root)
    await expectNoAxeViolations(root, theme === 'light' ? lightContrastOff : {})
  })

  test('a field with no label renders none', async () => {
    const { root } = await renderField({ hint: 'Search the list.' }, 'input', { 'aria-label': 'Search' })
    expect(root.querySelector('label')).toBeNull()
    await expectNoAxeViolations(root)
  })
})

describe.each(['light', 'dark'])('%s input', (theme) => {
  beforeEach(() => {
    document.documentElement.setAttribute('data-bs-theme', theme)
  })
  afterEach(() => {
    cleanup()
    document.documentElement.removeAttribute('data-bs-theme')
  })

  test('typing writes v-model, and a parent change shows in the control', async () => {
    const { root, model, updates } = await renderField({ label: 'City' }, 'input', {}, 'Oslo')
    const input = tag(root, 'input')
    expect(input.value).toBe('Oslo')
    await userEvent.clear(input)
    await userEvent.type(input, 'Lima')
    expect(model.value).toBe('Lima')
    expect(updates.at(-1)).toBe('Lima')
    model.value = 'Quito'
    await nextTick()
    expect(input.value).toBe('Quito')
  })

  test('a missing v-model renders an empty control', async () => {
    const { root } = await renderField({ label: 'City' }, 'input', {}, undefined)
    expect(tag(root, 'input').value).toBe('')
  })

  test('Tab reaches the control and a label press focuses it', async () => {
    const { root } = await renderField({ label: 'City' })
    const input = tag(root, 'input')
    const before = document.createElement('button')
    before.textContent = 'before'
    root.prepend(before)
    before.focus()
    await userEvent.tab()
    expect(document.activeElement).toBe(input)
    before.focus()
    await userEvent.click(element(root, 'label'))
    expect(document.activeElement).toBe(input)
  })

  test.each<[Record<string, unknown>, string]>([
    [{ size: 'sm' }, 'form-control form-control-sm'],
    [{ size: 'lg' }, 'form-control form-control-lg'],
    [{ size: 'md' }, 'form-control'],
    // A size outside the map, a prototype key included, adds no class.
    [{ size: 'constructor' }, 'form-control'],
    [{ plaintext: true }, 'form-control-plaintext'],
    [{ plaintext: true, size: 'sm' }, 'form-control-plaintext form-control-sm'],
    [{ invalid: true }, 'form-control is-invalid'],
    [{ valid: true }, 'form-control is-valid'],
    [{ invalid: true, valid: true }, 'form-control is-invalid'],
  ])('%o sets the classes %s', async (props, classes) => {
    const screen = await render(TInput, { props, attrs: { 'aria-label': 'Value' } })
    const input = tag(screen.container, 'input')
    expect(input.className).toBe(classes)
    expect(input.getAttribute('aria-invalid')).toBe(props['invalid'] === true ? 'true' : null)
    expectClassContract(screen.container)
  })

  test('plaintext and readonly controls keep their value and take no typing; disabled takes no focus', async () => {
    const screen = await render({
      render: () => [
        h(TInput, { plaintext: true, modelValue: 'fixed', 'aria-label': 'Plain' }),
        h(TInput, { readonly: true, modelValue: 'kept', 'aria-label': 'Read only' }),
        h(TInput, { disabled: true, modelValue: 'off', 'aria-label': 'Disabled' }),
      ],
    })
    const [plain, readonly, disabled] = [...screen.container.querySelectorAll('input')]
    if (!plain || !readonly || !disabled) throw new Error('Missing inputs')
    expect(plain.readOnly).toBe(true)
    expect(readonly.readOnly).toBe(true)
    expect(readonly.className).toBe('form-control')
    expect(disabled.disabled).toBe(true)
    await userEvent.type(readonly, 'x')
    expect(readonly.value).toBe('kept')
    await userEvent.type(plain, 'x')
    expect(plain.value).toBe('fixed')
    disabled.focus()
    expect(document.activeElement).not.toBe(disabled)
    expectClassContract(screen.container)
    await expectNoAxeViolations(screen.container)
  })

  test('a standalone control has no id, and its own attributes win over the field', async () => {
    const alone = await render(TInput, { attrs: { 'aria-label': 'Alone', name: 'alone' } })
    const input = tag(alone.container, 'input')
    expect(input.hasAttribute('id')).toBe(false)
    expect(input.hasAttribute('aria-describedby')).toBe(false)
    expect(input.required).toBe(false)
    expect(input.name).toBe('alone')
    cleanup()
    const { root } = await renderField({ label: 'Own', hint: 'A hint.' }, 'input', {
      'aria-describedby': 'elsewhere',
    })
    expect(element(root, 'input').getAttribute('aria-describedby')).toBe('elsewhere')
  })

  test('its own invalid state marks it inside a valid field; the feedback follows the field alone', async () => {
    const { root } = await renderField({ label: 'Code', valid: true, feedback: 'Looks good.' }, 'input', {
      invalid: true,
    })
    const input = tag(root, 'input')
    expect(input.className).toBe('form-control is-invalid')
    expect(input.getAttribute('aria-invalid')).toBe('true')
    expect(root.querySelector('.invalid-feedback')).toBeNull()
    expect(element(root, '.valid-feedback').textContent.trim()).toBe('Looks good.')
  })

  test('a number input writes a string', async () => {
    const { root, model, updates } = await renderField({ label: 'Count' }, 'input', { type: 'number' }, '')
    await userEvent.type(tag(root, 'input'), '12.50')
    expect(updates.length).toBeGreaterThan(0)
    expect(updates.every((value) => typeof value === 'string')).toBe(true)
    expect(model.value).toBe('12.50')
    expect(tag(root, 'input').value).toBe('12.50')
  })

  test('nothing is written while an IME composition runs; its end writes the text', async () => {
    const { root, updates } = await renderField({ label: 'Name' })
    const input = tag(root, 'input')
    input.dispatchEvent(new CompositionEvent('compositionstart', { bubbles: true }))
    input.value = 'に'
    input.dispatchEvent(new InputEvent('input', { bubbles: true, isComposing: true }))
    input.value = '日本'
    input.dispatchEvent(new InputEvent('input', { bubbles: true, isComposing: true }))
    expect(updates).toEqual([])
    input.dispatchEvent(new CompositionEvent('compositionend', { bubbles: true, data: '日本' }))
    expect(updates).toEqual(['日本'])
    // Some engines fire a last, non-composing input after the composition ends: it writes the same text again.
    input.dispatchEvent(new InputEvent('input', { bubbles: true }))
    expect(updates.at(-1)).toBe('日本')
    expect(new Set(updates)).toEqual(new Set(['日本']))
  })

  test('its own required attribute falls through outside a required field; field attributes go on the root', async () => {
    const screen = await render({
      render: () =>
        h(
          TFormField,
          { label: 'Code', class: 'col-6', 'data-field': 'code' },
          {
            default: () => h(TInput, { required: true }),
          },
        ),
    })
    const field = element(screen.container, '.mb-3')
    expect(field.className).toBe('mb-3 col-6')
    expect(field.dataset['field']).toBe('code')
    expect(tag(screen.container, 'input').required).toBe(true)
  })

  test('an id set on the control replaces the field id, so the label no longer names it', async () => {
    const { root } = await renderField({ label: 'Own id' }, 'input', { id: 'own' })
    expect(tag(root, 'input').id).toBe('own')
    const label = tag(root, 'label')
    expect(label.htmlFor).not.toBe('own')
    expect(label.control).toBeNull()
  })

  test('v-model.trim and v-model.number apply as the value is written', async () => {
    const updates: unknown[] = []
    const screen = await render({
      render: () =>
        h(TInput, {
          'aria-label': 'Count',
          modelModifiers: { trim: true, number: true },
          'onUpdate:modelValue': (value: unknown) => updates.push(value),
        }),
    })
    await userEvent.type(tag(screen.container, 'input'), ' 12 ')
    expect(updates.at(-1)).toBe(12)
  })
})

describe.each(['light', 'dark'])('%s textarea', (theme) => {
  beforeEach(() => {
    document.documentElement.setAttribute('data-bs-theme', theme)
  })
  afterEach(() => {
    cleanup()
    document.documentElement.removeAttribute('data-bs-theme')
  })

  test('renders a Tabler textarea in a field, with rows, and writes v-model', async () => {
    const { root, model } = await renderField(
      { label: 'Notes', hint: 'Plain text.', feedback: 'Too long.', invalid: true },
      'textarea',
      { rows: 4 },
      'first',
    )
    const textarea = tag(root, 'textarea')
    expect(textarea.className).toBe('form-control is-invalid')
    expect(textarea.rows).toBe(4)
    expect(textarea.value).toBe('first')
    expect(tag(root, 'label').htmlFor).toBe(textarea.id)
    expect(textarea.getAttribute('aria-invalid')).toBe('true')
    expect(textarea.getAttribute('aria-describedby')).toBe(
      `${element(root, '.invalid-feedback').id} ${element(root, '.form-text').id}`,
    )
    await userEvent.clear(textarea)
    await userEvent.type(textarea, 'line one{Enter}line two')
    expect(model.value).toBe('line one\nline two')
    model.value = 'reset'
    await nextTick()
    expect(textarea.value).toBe('reset')
    expectClassContract(root)
    await expectNoAxeViolations(root, theme === 'light' ? lightContrastOff : {})
  })

  test.each<[Record<string, unknown>, string]>([
    [{ size: 'sm' }, 'form-control form-control-sm'],
    [{ size: 'lg' }, 'form-control form-control-lg'],
    [{ size: 'constructor' }, 'form-control'],
    [{ valid: true }, 'form-control is-valid'],
    [{ invalid: true, valid: true }, 'form-control is-invalid'],
  ])('%o sets the classes %s', async (props, classes) => {
    const screen = await render(TTextarea, { props, attrs: { 'aria-label': 'Notes' } })
    expect(element(screen.container, 'textarea').className).toBe(classes)
    expectClassContract(screen.container)
  })

  test('readonly and disabled pass to the textarea; no rows leaves the browser default', async () => {
    const screen = await render({
      render: () => [
        h(TTextarea, { readonly: true, modelValue: 'kept', 'aria-label': 'Read only' }),
        h(TTextarea, { disabled: true, 'aria-label': 'Disabled' }),
      ],
    })
    const [readonly, disabled] = [...screen.container.querySelectorAll('textarea')]
    if (!readonly || !disabled) throw new Error('Missing textareas')
    expect(readonly.readOnly).toBe(true)
    expect(readonly.hasAttribute('rows')).toBe(false)
    expect(disabled.disabled).toBe(true)
    await userEvent.type(readonly, 'x')
    expect(readonly.value).toBe('kept')
    await expectNoAxeViolations(screen.container)
  })
})
