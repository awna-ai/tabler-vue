import { userEvent } from 'vitest/browser'
import { afterEach, beforeEach, describe, expect, test } from 'vitest'
import { cleanup, render } from 'vitest-browser-vue'
import { h, nextTick, shallowRef, type Component } from 'vue'
import { TColorInput, TFormField, type TColorInputOption } from '../src/index'
import { expectNoAxeViolations } from './support/axe'
import { expectClassContract } from './support/class-contract'

function element(root: ParentNode, selector: string): HTMLElement {
  const found = root.querySelector<HTMLElement>(selector)
  if (!found) throw new Error(`Missing ${selector}`)
  return found
}
// Never empty, so a check over every input cannot pass on a group that rendered none.
function inputs(root: ParentNode): HTMLInputElement[] {
  const found = [...root.querySelectorAll('input')]
  if (found.length === 0) throw new Error('Missing inputs')
  return found
}
function input(root: ParentNode, index = 0): HTMLInputElement {
  const found = inputs(root)[index]
  if (!found) throw new Error(`Missing input ${String(index)}`)
  return found
}
// Tabler hides the input under its swatch, so a pointer presses the swatch, as a person does.
const swatchOf = (root: ParentNode, index: number): HTMLElement =>
  element(root, `.row > :nth-child(${String(index + 1)}) .form-colorinput-color`)
const checkedValues = (root: ParentNode): string[] =>
  inputs(root)
    .filter((box) => box.checked)
    .map((box) => box.value)
// Tabler's invalid and valid text colours fall under AA in the light theme (see the form field's docs page); the dark
// theme keeps every rule on.
const lightContrastOff = { rules: { 'color-contrast': { enabled: false } } }

const colors: TColorInputOption[] = [
  { value: 'ink', label: 'Ink', color: 'dark' },
  { value: 'paper', label: 'Paper', color: 'white' },
  { value: 'sky', label: 'Sky', color: 'azure', disabled: true },
  { value: 'leaf', label: 'Leaf', color: 'green' },
  { value: 'mist', label: 'Mist', color: 'light' },
]

// A group bound to a parent ref as `v-model` binds it, optionally inside a field. `accept` lets the parent take,
// change or reject each write.
async function renderBound(
  props: Record<string, unknown>,
  initial: unknown,
  field?: Record<string, unknown>,
  accept: (value: unknown) => unknown = (value) => value,
) {
  const model = shallowRef<unknown>(initial)
  const updates: unknown[] = []
  const control = () =>
    h(TColorInput as Component, {
      label: 'Colour',
      options: colors,
      modelValue: model.value,
      'onUpdate:modelValue': (value: unknown) => {
        updates.push(value)
        model.value = accept(value)
      },
      ...props,
    })
  const screen = await render({
    render: () => (field ? h(TFormField, field, { default: control }) : control()),
  })
  return { screen, model, updates, root: screen.container }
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

themed('color input', (theme) => {
  test('renders Tabler colour swatches as one named radio group, the model checked', async () => {
    const { root } = await renderBound({}, 'leaf')
    const group = element(root, '[role="radiogroup"]')
    expect(group.parentElement).toBe(root)
    const heading = element(group, ':scope > .form-label')
    expect(heading.textContent.trim()).toBe('Colour')
    expect(group.getAttribute('aria-labelledby')).toBe(heading.id)
    expect(group.hasAttribute('aria-describedby')).toBe(false)
    const row = element(group, ':scope > .row')
    expect(row.className).toBe('row g-2')
    expect([...row.children].every((column) => column.className === 'col-auto')).toBe(true)
    const labels = [...row.querySelectorAll(':scope > .col-auto > label')].map((label) => label.className)
    expect(labels).toEqual([
      'form-colorinput',
      'form-colorinput form-colorinput-light',
      'form-colorinput',
      'form-colorinput',
      'form-colorinput form-colorinput-light',
    ])
    const first = input(root)
    expect(first.type).toBe('radio')
    expect(first.className).toBe('form-colorinput-input')
    expect(first.value).toBe('ink')
    expect(first.getAttribute('aria-label')).toBe('Ink')
    const swatches = [...root.querySelectorAll('.form-colorinput-color')]
    expect(swatches.map((swatch) => swatch.className)).toEqual([
      'form-colorinput-color bg-dark',
      'form-colorinput-color bg-white',
      'form-colorinput-color bg-azure',
      'form-colorinput-color bg-green',
      'form-colorinput-color bg-light',
    ])
    expect(swatches[0]?.previousElementSibling).toBe(first)
    expect(swatches[0]?.textContent).toBe('')
    expect(new Set(inputs(root).map((radio) => radio.name)).size).toBe(1)
    expect(first.name).not.toBe('')
    expect(checkedValues(root)).toEqual(['leaf'])
    expect(input(root, 2).disabled).toBe(true)
    expect(inputs(root).some((radio) => radio.required || radio.hasAttribute('aria-invalid'))).toBe(false)
    expectClassContract(root)
    await expectNoAxeViolations(root)
  })

  test('rounded makes every swatch a circle', async () => {
    const { root } = await renderBound({ rounded: true }, 'ink')
    const swatches = [...root.querySelectorAll('.form-colorinput-color')]
    expect(swatches.every((swatch) => swatch.classList.contains('rounded-circle'))).toBe(true)
    expect(swatches[0]?.className).toBe('form-colorinput-color bg-dark rounded-circle')
    expectClassContract(root)
  })

  test('choosing a swatch writes v-model, and a parent change shows', async () => {
    const { root, model, updates } = await renderBound({}, 'ink')
    await userEvent.click(swatchOf(root, 3))
    expect(model.value).toBe('leaf')
    expect(updates).toEqual(['leaf'])
    expect(checkedValues(root)).toEqual(['leaf'])
    model.value = 'paper'
    await nextTick()
    expect(checkedValues(root)).toEqual(['paper'])
  })

  test('a parent that rejects or changes a choice keeps the swatches on their model', async () => {
    const rejected = await renderBound({}, 'ink', undefined, () => 'ink')
    await userEvent.click(swatchOf(rejected.root, 3))
    await nextTick()
    expect(checkedValues(rejected.root)).toEqual(['ink'])
    cleanup()
    const changed = await renderBound({}, 'ink', undefined, () => 'mist')
    await userEvent.click(swatchOf(changed.root, 3))
    await nextTick()
    expect(checkedValues(changed.root)).toEqual(['mist'])
  })

  test('multiple makes checkboxes whose v-model is a new array in the order they were checked', async () => {
    const initial = ['leaf']
    const { root, model, updates } = await renderBound({ multiple: true }, initial)
    const group = element(root, '[role="group"]')
    expect(group.getAttribute('aria-labelledby')).toBe(element(group, ':scope > .form-label').id)
    expect(inputs(root).every((box) => box.type === 'checkbox' && !box.hasAttribute('name'))).toBe(true)
    await userEvent.click(swatchOf(root, 0))
    expect(model.value).toEqual(['leaf', 'ink'])
    expect(initial).toEqual(['leaf'])
    await userEvent.click(swatchOf(root, 3))
    expect(updates).toEqual([['leaf', 'ink'], ['ink']])
    expect(checkedValues(root)).toEqual(['ink'])
    expectClassContract(root)
    await expectNoAxeViolations(root)
  })

  test('the keyboard enters on the checked swatch, and arrow keys move and check, skipping a disabled one', async () => {
    const { root, model } = await renderBound({}, 'paper')
    await userEvent.tab()
    expect(document.activeElement).toBe(input(root, 1))
    await userEvent.keyboard('{ArrowRight}')
    expect(document.activeElement).toBe(input(root, 3))
    expect(model.value).toBe('leaf')
  })

  test('the space bar toggles a swatch in a multiple group', async () => {
    const { root, model } = await renderBound({ multiple: true }, [])
    await userEvent.tab()
    expect(document.activeElement).toBe(input(root, 0))
    await userEvent.keyboard(' ')
    expect(model.value).toEqual(['ink'])
    await userEvent.keyboard(' ')
    expect(model.value).toEqual([])
  })

  test('disabled disables every swatch', async () => {
    const { root, model } = await renderBound({ disabled: true }, 'ink')
    expect(inputs(root).every((radio) => radio.disabled)).toBe(true)
    await userEvent.click(swatchOf(root, 3), { force: true })
    expect(model.value).toBe('ink')
  })

  test('inside a field the group is described by it, and required marks the label and the radios only', async () => {
    const single = await renderBound({}, undefined, {
      controlId: 'colour',
      hint: 'Pick one.',
      required: true,
    })
    const group = element(single.root, '[role="radiogroup"]')
    expect(group.getAttribute('aria-describedby')).toBe('colour-hint')
    expect(element(group, ':scope > .form-label').className).toBe('form-label required')
    expect(inputs(single.root).every((radio) => radio.required)).toBe(true)
    await expectNoAxeViolations(single.root)
    cleanup()
    const many = await renderBound({ multiple: true }, [], { controlId: 'colour', required: true })
    expect(element(many.root, '[role="group"] > .form-label').className).toBe('form-label required')
    expect(inputs(many.root).some((box) => box.required)).toBe(false)
  })

  test('an invalid field marks every swatch invalid; valid draws no state, as Tabler draws none', async () => {
    const invalid = await renderBound({}, 'ink', {
      controlId: 'colour',
      feedback: 'Pick another.',
      invalid: true,
    })
    expect(inputs(invalid.root).every((radio) => radio.getAttribute('aria-invalid') === 'true')).toBe(true)
    expectClassContract(invalid.root)
    await expectNoAxeViolations(invalid.root, theme === 'light' ? lightContrastOff : {})
    cleanup()
    const own = await renderBound({ invalid: true, multiple: true }, [])
    expect(inputs(own.root).every((box) => box.getAttribute('aria-invalid') === 'true')).toBe(true)
    cleanup()
    const valid = await renderBound({ valid: true }, 'ink', { controlId: 'colour', valid: true })
    expect(inputs(valid.root).some((radio) => radio.hasAttribute('aria-invalid'))).toBe(false)
    expect(valid.root.querySelector('.is-valid, .is-invalid')).toBeNull()
  })

  test('a name of the app’s is every swatch’s name', async () => {
    const { root } = await renderBound({ name: 'colour' }, 'ink')
    expect(inputs(root).every((radio) => radio.name === 'colour')).toBe(true)
  })
})
