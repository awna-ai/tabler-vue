import { userEvent } from 'vitest/browser'
import { afterEach, beforeEach, describe, expect, test } from 'vitest'
import { cleanup, render } from 'vitest-browser-vue'
import { h, nextTick, shallowRef, type Component } from 'vue'
import { TFormField, TImageCheck, type TImageCheckOption } from '../src/index'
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
// Tabler hides the input under its figure, so a pointer presses the figure, as a person does.
const figureOf = (root: ParentNode, index: number): HTMLElement =>
  element(root, `.row > :nth-child(${String(index + 1)}) .form-imagecheck-figure`)
const checkedValues = (root: ParentNode): string[] =>
  inputs(root)
    .filter((box) => box.checked)
    .map((box) => box.value)
// Tabler's invalid and valid text colours fall under AA in the light theme (see the form field's docs page); the dark
// theme keeps every rule on.
const lightContrastOff = { rules: { 'color-contrast': { enabled: false } } }

// Small inline pictures, so the specs fetch nothing.
const picture = (fill: string) =>
  `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="80" height="60"><rect width="80" height="60" fill="${fill}"/></svg>`)}`
const layouts: TImageCheckOption[] = [
  { value: 'grid', label: 'Grid', src: picture('#206bc4') },
  { value: 'list', label: 'List', src: picture('#2fb344'), disabled: true },
  { value: 'board', label: 'Board', src: picture('#d63939') },
  { value: 'calendar', label: 'Calendar', src: picture('#f59f00') },
]

// A group bound to a parent ref as `v-model` binds it, optionally inside a field. `accept` lets the parent take,
// change or reject each write.
async function renderBound(
  props: Record<string, unknown>,
  initial: unknown,
  field?: Record<string, unknown>,
  accept: (value: unknown) => unknown = (value) => value,
  slots?: Record<string, unknown>,
) {
  const model = shallowRef<unknown>(initial)
  const updates: unknown[] = []
  const control = () =>
    h(
      TImageCheck as Component,
      {
        label: 'Layout',
        options: layouts,
        modelValue: model.value,
        'onUpdate:modelValue': (value: unknown) => {
          updates.push(value)
          model.value = accept(value)
        },
        ...props,
      },
      slots,
    )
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

themed('image check', (theme) => {
  test('renders Tabler image checks as one named radio group, the model checked', async () => {
    const { root } = await renderBound({}, 'board')
    const group = element(root, '[role="radiogroup"]')
    expect(group.parentElement).toBe(root)
    const heading = element(group, '.form-label')
    expect(heading.textContent.trim()).toBe('Layout')
    expect(group.getAttribute('aria-labelledby')).toBe(heading.id)
    expect(group.hasAttribute('aria-describedby')).toBe(false)
    const row = element(group, ':scope > .row')
    expect(row.className).toBe('row g-2')
    expect([...row.children].map((column) => column.className)).toEqual([
      'col-auto',
      'col-auto',
      'col-auto',
      'col-auto',
    ])
    const label = element(row, ':scope > .col-auto > label')
    expect(label.className).toBe('form-imagecheck')
    const first = input(root)
    expect(first.parentElement).toBe(label)
    expect(first.type).toBe('radio')
    expect(first.className).toBe('form-imagecheck-input')
    expect(first.value).toBe('grid')
    expect(first.getAttribute('aria-label')).toBe('Grid')
    const figure = element(label, ':scope > .form-imagecheck-figure')
    expect(figure.previousElementSibling).toBe(first)
    const image = element(figure, ':scope > img')
    expect(image.className).toBe('form-imagecheck-image')
    expect(image.getAttribute('alt')).toBe('')
    expect(image.getAttribute('src')).toBe(layouts[0]?.src)
    expect(label.querySelector('.form-imagecheck-caption')).toBeNull()
    const names = new Set(inputs(root).map((radio) => radio.name))
    expect(names.size).toBe(1)
    expect(first.name).not.toBe('')
    expect(checkedValues(root)).toEqual(['board'])
    expect(input(root, 1).disabled).toBe(true)
    expect(inputs(root).some((radio) => radio.required || radio.hasAttribute('aria-invalid'))).toBe(false)
    expectClassContract(root)
    await expectNoAxeViolations(root)
  })

  test('choosing a picture writes v-model, and a parent change shows', async () => {
    const { root, model, updates } = await renderBound({}, 'grid')
    await userEvent.click(figureOf(root, 2))
    expect(model.value).toBe('board')
    expect(updates).toEqual(['board'])
    expect(checkedValues(root)).toEqual(['board'])
    model.value = 'calendar'
    await nextTick()
    expect(checkedValues(root)).toEqual(['calendar'])
  })

  test('a parent that rejects or changes a choice keeps the group on its model', async () => {
    const rejected = await renderBound({}, 'grid', undefined, () => 'grid')
    await userEvent.click(figureOf(rejected.root, 2))
    await nextTick()
    expect(checkedValues(rejected.root)).toEqual(['grid'])
    cleanup()
    const changed = await renderBound({}, 'grid', undefined, () => 'calendar')
    await userEvent.click(figureOf(changed.root, 2))
    await nextTick()
    expect(checkedValues(changed.root)).toEqual(['calendar'])
  })

  test('multiple makes checkboxes whose v-model is a new array in the order they were checked', async () => {
    const initial = ['calendar']
    const { root, model, updates } = await renderBound({ multiple: true }, initial)
    const group = element(root, '[role="group"]')
    expect(root.querySelector('[role="radiogroup"]')).toBeNull()
    expect(group.getAttribute('aria-labelledby')).toBe(element(group, '.form-label').id)
    expect(inputs(root).every((box) => box.type === 'checkbox' && !box.hasAttribute('name'))).toBe(true)
    await userEvent.click(figureOf(root, 0))
    expect(model.value).toEqual(['calendar', 'grid'])
    expect(model.value).not.toBe(initial)
    expect(initial).toEqual(['calendar'])
    await userEvent.click(figureOf(root, 3))
    expect(model.value).toEqual(['grid'])
    expect(updates).toEqual([['calendar', 'grid'], ['grid']])
    expect(checkedValues(root)).toEqual(['grid'])
    expectClassContract(root)
    await expectNoAxeViolations(root)
  })

  test('a multiple group bound to a string starts a new array, and a single group bound to an array chooses none', async () => {
    const list = await renderBound({ multiple: true }, 'grid')
    expect(checkedValues(list.root)).toEqual([])
    await userEvent.click(figureOf(list.root, 2))
    expect(list.model.value).toEqual(['board'])
    cleanup()
    const single = await renderBound({}, ['grid'])
    expect(checkedValues(single.root)).toEqual([])
  })

  test('the keyboard enters on the checked radio, and arrow keys move and check, skipping a disabled one', async () => {
    const { root, model } = await renderBound({}, 'grid')
    await userEvent.tab()
    expect(document.activeElement).toBe(input(root, 0))
    await userEvent.keyboard('{ArrowRight}')
    expect(document.activeElement).toBe(input(root, 2))
    expect(model.value).toBe('board')
    expect(checkedValues(root)).toEqual(['board'])
  })

  test('the space bar toggles a checkbox in a multiple group', async () => {
    const { root, model } = await renderBound({ multiple: true }, [])
    await userEvent.tab()
    expect(document.activeElement).toBe(input(root, 0))
    await userEvent.keyboard(' ')
    expect(model.value).toEqual(['grid'])
    await userEvent.keyboard(' ')
    expect(model.value).toEqual([])
  })

  test('captions show each label under its picture', async () => {
    const { root } = await renderBound({ captions: true }, 'grid')
    const figure = element(root, '.form-imagecheck-figure')
    const caption = element(figure, ':scope > .form-imagecheck-caption')
    expect(caption.textContent.trim()).toBe('Grid')
    expect(caption.previousElementSibling?.className).toBe('form-imagecheck-image')
    expect(input(root).getAttribute('aria-label')).toBe('Grid')
    expectClassContract(root)
    await expectNoAxeViolations(root)
  })

  test.each([
    [2, 'col-6'],
    [3, 'col-4'],
    [4, 'col-3'],
    [6, 'col-2'],
    ['auto', 'col-auto'],
  ])('columns %s puts each image check in %s', async (columns, expected) => {
    const { root } = await renderBound({ columns }, 'grid')
    const row = element(root, '.row')
    expect([...row.children].every((column) => column.className === expected)).toBe(true)
    expectClassContract(root)
  })

  test('the image slot replaces the picture inside Tabler’s image span, with the option', async () => {
    const { root } = await renderBound({}, 'grid', undefined, undefined, {
      image: ({ option }: { option: TImageCheckOption }) =>
        h('span', { class: 'avatar avatar-xl' }, option.label.slice(0, 2)),
    })
    const figure = element(root, '.form-imagecheck-figure')
    const holder = element(figure, ':scope > span.form-imagecheck-image')
    expect(holder.innerHTML).toBe('<span class="avatar avatar-xl">Gr</span>')
    expect(root.querySelector('img')).toBeNull()
    expectClassContract(root)
    // Tabler fades an unchecked image to 0.64 opacity, so an avatar's initials there measure 2.28:1 in the light theme
    // (see the image check's docs page); a checked one and the dark theme keep every rule on.
    await expectNoAxeViolations(root, theme === 'light' ? lightContrastOff : {})
  })

  test('checked avatars pass every axe rule in both themes, contrast included', async () => {
    const { root } = await renderBound(
      { multiple: true },
      ['grid', 'board', 'calendar'],
      undefined,
      undefined,
      {
        image: ({ option }: { option: TImageCheckOption }) =>
          h('span', { class: 'avatar avatar-xl' }, option.label.slice(0, 2)),
      },
    )
    expect(checkedValues(root)).toEqual(['grid', 'board', 'calendar'])
    await expectNoAxeViolations(root)
  })

  test('disabled disables every image check', async () => {
    const { root, model } = await renderBound({ disabled: true }, 'grid')
    expect(inputs(root).every((radio) => radio.disabled)).toBe(true)
    await userEvent.click(figureOf(root, 2), { force: true })
    expect(model.value).toBe('grid')
  })

  test('inside a field the group is described by it, required marks the label and the radios', async () => {
    const { root } = await renderBound({}, undefined, {
      controlId: 'layout',
      hint: 'Pick one.',
      required: true,
    })
    const group = element(root, '[role="radiogroup"]')
    expect(group.getAttribute('aria-describedby')).toBe('layout-hint')
    expect(element(group, ':scope > .form-label').className).toBe('form-label required')
    expect(inputs(root).every((radio) => radio.required)).toBe(true)
    expect(inputs(root).some((radio) => radio.id !== '')).toBe(false)
    await expectNoAxeViolations(root)
  })

  test('a required multiple group marks its label and never its checkboxes', async () => {
    const { root } = await renderBound({ multiple: true }, [], { controlId: 'layout', required: true })
    expect(element(root, '[role="group"] > .form-label').className).toBe('form-label required')
    expect(inputs(root).some((box) => box.required)).toBe(false)
  })

  test('an invalid field marks every input invalid; valid draws no state, as Tabler draws none', async () => {
    const invalid = await renderBound({}, 'grid', {
      controlId: 'layout',
      feedback: 'Pick another.',
      invalid: true,
    })
    expect(inputs(invalid.root).every((radio) => radio.getAttribute('aria-invalid') === 'true')).toBe(true)
    expect(element(invalid.root, '[role="radiogroup"]').getAttribute('aria-describedby')).toBe(
      'layout-feedback',
    )
    expectClassContract(invalid.root)
    await expectNoAxeViolations(invalid.root, theme === 'light' ? lightContrastOff : {})
    cleanup()
    const own = await renderBound({ invalid: true }, 'grid')
    expect(inputs(own.root).every((radio) => radio.getAttribute('aria-invalid') === 'true')).toBe(true)
    cleanup()
    const valid = await renderBound({ valid: true }, 'grid', { controlId: 'layout', valid: true })
    expect(inputs(valid.root).some((radio) => radio.hasAttribute('aria-invalid'))).toBe(false)
    expect(valid.root.querySelector('.is-valid, .is-invalid')).toBeNull()
  })

  test('a name of the app’s is every radio’s and every checkbox’s name', async () => {
    const single = await renderBound({ name: 'layout' }, 'grid')
    expect(inputs(single.root).every((radio) => radio.name === 'layout')).toBe(true)
    cleanup()
    const multiple = await renderBound({ name: 'layouts', multiple: true }, [])
    expect(inputs(multiple.root).every((box) => box.name === 'layouts')).toBe(true)
  })
})
