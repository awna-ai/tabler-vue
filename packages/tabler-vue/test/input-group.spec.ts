import { userEvent } from 'vitest/browser'
import { afterEach, beforeEach, describe, expect, test } from 'vitest'
import { cleanup, render } from 'vitest-browser-vue'
import { h, shallowRef, type VNodeChild } from 'vue'
import { TButton, TFormField, TInput, TInputGroup, TInputGroupText, TSelect } from '../src/index'
import { expectNoAxeViolations } from './support/axe'
import { expectClassContract } from './support/class-contract'

function element(root: ParentNode, selector: string): HTMLElement {
  const found = root.querySelector<HTMLElement>(selector)
  if (!found) throw new Error(`Missing ${selector}`)
  return found
}
function group(root: ParentNode): HTMLElement {
  return element(root, '.input-group')
}
function childClasses(root: ParentNode): string[] {
  return [...group(root).children].map((child) => `${child.tagName.toLowerCase()}.${child.className}`)
}
// Tabler's invalid and valid text colours fall under AA in the light theme (see the form field's docs page); the dark
// theme keeps every rule on.
const lightContrastOff = { rules: { 'color-contrast': { enabled: false } } }
// Set by the test config from TABLER_VUE_CORE: the CI matrix leg this run belongs to.
declare const __TABLER_VUE_CORE__: string
// Tabler 1.6.0 colours the dark group text gray-500 on its surface, 3.78:1 (#737373 on #171717, measured by axe); 1.7.5
// uses the secondary text colour, which passes. Single-character text such as `@` is not checked by axe.
const groupTextContrast = (theme: string) =>
  __TABLER_VUE_CORE__ === 'min' && theme === 'dark' ? { rules: { 'color-contrast': { enabled: false } } } : {}

// An input group around a TInput bound to a parent ref, optionally inside a field.
async function renderGroup(
  props: Record<string, unknown>,
  slots: Record<string, () => VNodeChild> = {},
  field?: Record<string, unknown>,
  inputProps: Record<string, unknown> = {},
) {
  const model = shallowRef<string | undefined>('tabler')
  const control = () =>
    h(TInputGroup, props, {
      ...slots,
      default: () =>
        h(TInput, {
          modelValue: model.value,
          'onUpdate:modelValue': (value: string | undefined) => (model.value = value),
          ...(field ? {} : { 'aria-label': 'Name' }),
          ...inputProps,
        }),
    })
  const screen = await render({
    render: () => (field ? h(TFormField, field, { default: control }) : control()),
  })
  return { screen, model, root: screen.container }
}

function themed(name: string, body: (theme: string) => void): void {
  describe.each(['light', 'dark'])(`%s ${name}`, (theme) => {
    beforeEach(() => {
      document.documentElement.setAttribute('data-bs-theme', theme)
    })
    afterEach(() => {
      cleanup()
      document.documentElement.removeAttribute('data-bs-theme')
    })
    body(theme)
  })
}

themed('input group', (theme) => {
  test('renders a Tabler input group with prepended and appended text around its control', async () => {
    const { root } = await renderGroup({ prepend: '@', append: '.com' })
    expect(group(root).parentElement).toBe(root)
    expect(group(root).className).toBe('input-group')
    expect(childClasses(root)).toEqual([
      'span.input-group-text',
      'input.form-control',
      'span.input-group-text',
    ])
    const texts = [...group(root).querySelectorAll('.input-group-text')].map((text) => text.textContent)
    expect(texts).toEqual(['@', '.com'])
    expect(group(root).hasAttribute('role')).toBe(false)
    expectClassContract(root)
    await expectNoAxeViolations(root, groupTextContrast(theme))
  })

  test('with no prepend or append it holds only its control', async () => {
    const { root } = await renderGroup({})
    expect(childClasses(root)).toEqual(['input.form-control'])
  })

  test('the control inside writes v-model, as it does outside a group', async () => {
    const { root, model } = await renderGroup({ prepend: 'https://' })
    const input = element(root, 'input')
    await userEvent.clear(input)
    await userEvent.type(input, 'example')
    expect(model.value).toBe('example')
  })

  test.each([
    [{ size: 'sm' }, 'input-group input-group-sm'],
    [{ size: 'lg' }, 'input-group input-group-lg'],
    [{ size: 'md' }, 'input-group'],
    [{ flat: true }, 'input-group input-group-flat'],
    [{ flat: true, size: 'sm' }, 'input-group input-group-sm input-group-flat'],
    [{ size: 'xl' }, 'input-group'],
    [{ size: 'constructor' }, 'input-group'],
  ])('maps %o to its classes', async (props, classes) => {
    const { root } = await renderGroup({ prepend: '$', ...props })
    expect(group(root).className).toBe(classes)
    expectClassContract(root)
  })

  test('the prepend and append slots take buttons, and replace the text props', async () => {
    const pressed: string[] = []
    const { root } = await renderGroup(
      { prepend: 'unused', append: 'unused' },
      {
        prepend: () => h(TInputGroupText, null, { default: () => '#' }),
        append: () => h(TButton, { onClick: () => pressed.push('go') }, { default: () => 'Go' }),
      },
    )
    expect(childClasses(root).map((name) => name.split('.')[0])).toEqual(['span', 'input', 'button'])
    expect(element(root, '.input-group-text').textContent).toBe('#')
    expect(group(root).textContent).not.toContain('unused')
    const button = element(root, 'button')
    expect(button.classList.contains('btn')).toBe(true)
    expect(button.parentElement).toBe(group(root))
    await userEvent.click(button)
    expect(pressed).toEqual(['go'])
    expectClassContract(root)
    await expectNoAxeViolations(root)
  })

  test('the input group text wraps an icon or a link, with its attributes', async () => {
    const { root } = await renderGroup(
      { flat: true },
      {
        append: () =>
          h(
            TInputGroupText,
            { title: 'Clear' },
            {
              default: () =>
                h('a', { href: '#clear', class: 'link-secondary', 'aria-label': 'Clear the name' }, [
                  h('svg', { 'aria-hidden': 'true', width: 16, height: 16 }),
                ]),
            },
          ),
      },
    )
    const text = element(root, '.input-group-text')
    expect(text.tagName).toBe('SPAN')
    expect(text.className).toBe('input-group-text')
    expect(text.getAttribute('title')).toBe('Clear')
    expect(element(text, 'a').getAttribute('aria-label')).toBe('Clear the name')
    expectClassContract(root)
    await expectNoAxeViolations(root)
  })

  test('the keyboard moves through the group in order: prepended button, control, appended button', async () => {
    const { root } = await renderGroup(
      {},
      {
        prepend: () => h(TButton, null, { default: () => 'Before' }),
        append: () => h(TButton, null, { default: () => 'After' }),
      },
    )
    const [before, after] = [...root.querySelectorAll('button')]
    await userEvent.tab()
    expect(document.activeElement).toBe(before)
    await userEvent.tab()
    expect(document.activeElement).toBe(element(root, 'input'))
    await userEvent.tab()
    expect(document.activeElement).toBe(after)
  })

  test('other attributes go on the group root', async () => {
    const { root } = await renderGroup({ prepend: '@', class: 'mb-2', 'data-test': 'group' })
    expect(group(root).className).toBe('input-group mb-2')
    expect(group(root).dataset['test']).toBe('group')
  })

  test('inside a field its control takes the field id, label, description and state', async () => {
    const { root } = await renderGroup(
      { prepend: '@' },
      {},
      { label: 'Username', hint: 'Letters only.', feedback: 'Taken.', invalid: true, required: true },
    )
    const input = element(root, 'input') as HTMLInputElement
    expect(element(root, 'label.form-label').getAttribute('for')).toBe(input.id)
    expect(input.id).not.toBe('')
    expect(input.className).toBe('form-control is-invalid')
    expect(input.getAttribute('aria-invalid')).toBe('true')
    expect(input.required).toBe(true)
    expect(input.getAttribute('aria-describedby')).toBe(
      `${element(root, '.invalid-feedback').id} ${element(root, '.form-text').id}`,
    )
    // The feedback and hint follow the group, not inside it, so the group needs no `has-validation`.
    expect(element(root, '.invalid-feedback').parentElement).toBe(group(root).parentElement)
    expect(group(root).className).toBe('input-group')
    expectClassContract(root)
    await expectNoAxeViolations(root, theme === 'light' ? lightContrastOff : {})
  })

  test.each([
    [{ invalid: true }, 'is-invalid'],
    [{ valid: true }, 'is-valid'],
  ])('a flat group borders its text in the control state %o', async (fieldProps, state) => {
    const { root } = await renderGroup(
      { flat: true, prepend: '@' },
      {},
      { label: 'Username', feedback: 'Checked.', ...fieldProps },
    )
    const input = element(root, 'input')
    expect(input.classList.contains(state)).toBe(true)
    const text = element(root, '.input-group-text')
    // Tabler's flat group borders its text from `:has(.form-control.is-invalid)` (or `.is-valid`), in the colour of
    // the control's own state border.
    const border = getComputedStyle(text).borderTopColor
    expect(border).toBe(getComputedStyle(input).borderTopColor)
    cleanup()
    const plain = await renderGroup({ flat: true, prepend: '@' }, {}, { label: 'Username' })
    expect(getComputedStyle(element(plain.root, '.input-group-text')).borderTopColor).not.toBe(border)
  })

  test('a select is a group control too', async () => {
    const model = shallowRef<string | undefined>('b')
    const screen = await render({
      render: () =>
        h(
          TInputGroup,
          { prepend: 'Letter' },
          {
            default: () =>
              h(TSelect, {
                modelValue: model.value,
                'onUpdate:modelValue': (value: string | undefined) => (model.value = value),
                options: [
                  { value: 'a', label: 'A' },
                  { value: 'b', label: 'B' },
                ],
                'aria-label': 'Letter',
              }),
          },
        ),
    })
    expect(childClasses(screen.container)).toEqual(['span.input-group-text', 'select.form-select'])
    await userEvent.selectOptions(element(screen.container, 'select'), 'a')
    expect(model.value).toBe('a')
    expectClassContract(screen.container)
    await expectNoAxeViolations(screen.container, groupTextContrast(theme))
  })
})
