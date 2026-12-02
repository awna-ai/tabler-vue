import { userEvent } from 'vitest/browser'
import { afterEach, beforeEach, describe, expect, test } from 'vitest'
import { cleanup, render } from 'vitest-browser-vue'
import { defineComponent, h, nextTick, shallowRef, type Component } from 'vue'
import { TFormField, TSelect, TSelectGroup, type TChoiceOption, type TSelectOption } from '../src/index'
import { expectNoAxeViolations } from './support/axe'
import { expectClassContract } from './support/class-contract'

function element(root: ParentNode, selector: string): HTMLElement {
  const found = root.querySelector<HTMLElement>(selector)
  if (!found) throw new Error(`Missing ${selector}`)
  return found
}
function select(root: ParentNode): HTMLSelectElement {
  const found = root.querySelector('select')
  if (!found) throw new Error('Missing select')
  return found
}
function inputs(root: ParentNode): HTMLInputElement[] {
  return [...root.querySelectorAll('input')]
}
function input(root: ParentNode, index = 0): HTMLInputElement {
  const found = inputs(root)[index]
  if (!found) throw new Error(`Missing input ${String(index)}`)
  return found
}
function optionTexts(root: ParentNode): string[] {
  return [...select(root).options].map((option) => option.text)
}
// Tabler's invalid and valid text colours fall under AA in the light theme (see the form field's docs page); the dark
// theme keeps every rule on.
const lightContrastOff = { rules: { 'color-contrast': { enabled: false } } }
// Tabler's checked select group item falls under AA in the dark theme: its primary text on the primary tint measures
// 3.23:1. In the light theme a checked box's secondary description on the same tint measures 4.29:1. Both are Tabler's
// own colours (see the select group's docs page); an unchecked group keeps every rule on in both themes.
const contrastOff = { rules: { 'color-contrast': { enabled: false } } }
const checkedContrastOff = (theme: string) => (theme === 'dark' ? contrastOff : {})

const fruits: TSelectOption[] = [
  { value: 'apple', label: 'Apple' },
  { value: 'pear', label: 'Pear', disabled: true },
  { value: 'plum', label: 'Plum' },
]
const languages: TChoiceOption[] = [
  { value: 'html', label: 'HTML' },
  { value: 'css', label: 'CSS', disabled: true },
  { value: 'js', label: 'JavaScript', description: 'In the browser.' },
  { value: 'php', label: 'PHP' },
]

// A control bound to a parent ref as `v-model` binds it, optionally inside a field. `accept` lets the parent take,
// change or reject each write.
async function renderBound(
  component: Component,
  props: Record<string, unknown>,
  initial: unknown,
  field?: Record<string, unknown>,
  accept: (value: unknown) => unknown = (value) => value,
) {
  const model = shallowRef<unknown>(initial)
  const updates: unknown[] = []
  const control = () =>
    h(component, {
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

themed('select', (theme) => {
  test('renders a Tabler select with its options, the model chosen', async () => {
    const { root } = await renderBound(TSelect, { options: fruits, 'aria-label': 'Fruit' }, 'plum')
    const control = select(root)
    expect(control.parentElement).toBe(root)
    expect(control.className).toBe('form-select')
    expect(optionTexts(root)).toEqual(['Apple', 'Pear', 'Plum'])
    expect([...control.options].map((option) => option.value)).toEqual(['apple', 'pear', 'plum'])
    expect(control.options[1]?.disabled).toBe(true)
    expect(control.value).toBe('plum')
    expect(control.hasAttribute('id')).toBe(false)
    expect(control.hasAttribute('aria-invalid')).toBe(false)
    expect(control.hasAttribute('required')).toBe(false)
    expect(control.getAttribute('aria-label')).toBe('Fruit')
    expectClassContract(root)
    await expectNoAxeViolations(root)
  })

  test('choosing an option writes v-model, and a parent change shows', async () => {
    const { root, model, updates } = await renderBound(
      TSelect,
      { options: fruits, 'aria-label': 'Fruit' },
      'apple',
    )
    await userEvent.selectOptions(select(root), 'plum')
    expect(model.value).toBe('plum')
    expect(updates).toEqual(['plum'])
    model.value = 'apple'
    await nextTick()
    expect(select(root).value).toBe('apple')
  })

  test('the select takes focus from the keyboard, and typing chooses an enabled option', async () => {
    const { root, model } = await renderBound(TSelect, { options: fruits, 'aria-label': 'Fruit' }, 'apple')
    await userEvent.tab()
    expect(document.activeElement).toBe(select(root))
    await userEvent.keyboard('p')
    expect(model.value).toBe('plum')
    expect(select(root).value).toBe('plum')
  })

  test('a placeholder is a first, empty option, chosen while the model is empty, and choosing it writes ""', async () => {
    const { root, model, updates } = await renderBound(
      TSelect,
      { options: fruits, placeholder: 'Pick a fruit', 'aria-label': 'Fruit' },
      undefined,
    )
    const control = select(root)
    expect(optionTexts(root)).toEqual(['Pick a fruit', 'Apple', 'Pear', 'Plum'])
    expect(control.options[0]?.value).toBe('')
    expect(control.options[0]?.disabled).toBe(false)
    expect(control.selectedIndex).toBe(0)
    await userEvent.selectOptions(control, 'apple')
    expect(model.value).toBe('apple')
    await userEvent.selectOptions(control, '')
    expect(updates).toEqual(['apple', ''])
    expect(control.selectedIndex).toBe(0)
    model.value = undefined
    await nextTick()
    expect(control.selectedIndex).toBe(0)
  })

  test('a model that matches no option chooses none, with or without a placeholder', async () => {
    const { root } = await renderBound(TSelect, { options: fruits, 'aria-label': 'Fruit' }, 'grape')
    expect(select(root).selectedIndex).toBe(-1)
    cleanup()
    const placeheld = await renderBound(
      TSelect,
      { options: fruits, placeholder: 'Pick', 'aria-label': 'Fruit' },
      'grape',
    )
    expect(select(placeheld.root).selectedIndex).toBe(-1)
  })

  test.each<[Record<string, unknown>, string]>([
    [{}, 'form-select'],
    [{ size: 'sm' }, 'form-select form-select-sm'],
    [{ size: 'md' }, 'form-select'],
    [{ size: 'lg' }, 'form-select form-select-lg'],
    [{ invalid: true }, 'form-select is-invalid'],
    [{ valid: true }, 'form-select is-valid'],
    [{ invalid: true, valid: true }, 'form-select is-invalid'],
    [{ size: 'lg', valid: true }, 'form-select form-select-lg is-valid'],
  ])('%o sets the classes %s', async (props, classes) => {
    const screen = await render(TSelect, { props: { options: fruits, 'aria-label': 'Fruit', ...props } })
    const control = select(screen.container)
    expect(control.className).toBe(classes)
    expect(control.getAttribute('aria-invalid')).toBe(props['invalid'] === true ? 'true' : null)
    expectClassContract(screen.container)
  })

  test('inside a field it takes the field id, label, description, required flag and state', async () => {
    const { root } = await renderBound(TSelect, { options: fruits, placeholder: 'Pick a fruit' }, undefined, {
      label: 'Fruit',
      hint: 'One per order.',
      feedback: 'Pick a fruit to go on.',
      invalid: true,
      required: true,
    })
    const control = select(root)
    expect(control.id).not.toBe('')
    expect(element(root, 'label.form-label').getAttribute('for')).toBe(control.id)
    expect(control.required).toBe(true)
    expect(control.validity.valueMissing).toBe(true)
    expect(control.className).toBe('form-select is-invalid')
    expect(control.getAttribute('aria-invalid')).toBe('true')
    expect(control.getAttribute('aria-describedby')).toBe(
      `${element(root, '.invalid-feedback').id} ${element(root, '.form-text').id}`,
    )
    await userEvent.selectOptions(control, 'plum')
    expect(control.validity.valueMissing).toBe(false)
    expectClassContract(root)
    await expectNoAxeViolations(root, theme === 'light' ? lightContrastOff : {})
  })

  test('the default slot holds the options when there is no options prop', async () => {
    const model = shallowRef<string | undefined>('b')
    const screen = await render({
      render: () =>
        h(
          TSelect,
          {
            modelValue: model.value,
            'onUpdate:modelValue': (value: string | undefined) => (model.value = value),
            placeholder: 'Pick a letter',
            'aria-label': 'Letter',
          },
          {
            default: () => [h('option', { value: 'a' }, 'A'), h('option', { value: 'b' }, 'B')],
          },
        ),
    })
    const control = select(screen.container)
    expect(optionTexts(screen.container)).toEqual(['Pick a letter', 'A', 'B'])
    expect(control.value).toBe('b')
    await userEvent.selectOptions(control, 'a')
    expect(model.value).toBe('a')
    model.value = 'b'
    await nextTick()
    expect(control.value).toBe('b')
    await expectNoAxeViolations(screen.container)
  })

  test('with no v-model and no placeholder the browser default stands: the last marked option, or the first enabled one', async () => {
    const unbound = await render(TSelect, {
      props: {
        options: [{ value: 'none', label: 'None', disabled: true }, ...fruits],
        'aria-label': 'Fruit',
      },
    })
    expect(select(unbound.container).value).toBe('apple')
    cleanup()
    const grouped = await render({
      render: () =>
        h(
          TSelect,
          { 'aria-label': 'Letter' },
          {
            default: () => [
              h('optgroup', { label: 'Closed', disabled: true }, [h('option', { value: 'a' }, 'A')]),
              h('option', { value: 'b' }, 'B'),
              h('option', { value: 'c' }, 'C'),
            ],
          },
        ),
    })
    expect(select(grouped.container).value).toBe('b')
    cleanup()
    const twice = await render({
      render: () =>
        h(
          TSelect,
          { 'aria-label': 'Letter' },
          {
            default: () => [
              h('option', { value: 'a', selected: true }, 'A'),
              h('option', { value: 'b', selected: true }, 'B'),
            ],
          },
        ),
    })
    expect(select(twice.container).value).toBe('b')
    cleanup()
    const screen = await render({
      render: () =>
        h(
          TSelect,
          { 'aria-label': 'Letter', name: 'letter' },
          {
            default: () => [
              h('option', { value: 'a' }, 'A'),
              h('option', { value: 'b', selected: true }, 'B'),
            ],
          },
        ),
    })
    const control = select(screen.container)
    expect(control.value).toBe('b')
    await userEvent.selectOptions(control, 'a')
    await nextTick()
    expect(control.value).toBe('a')
  })

  test('a bound empty model shows no option, fails a required check, and a parent that rejects a choice puts it back', async () => {
    const { root, updates } = await renderBound(
      TSelect,
      { options: fruits },
      undefined,
      { label: 'Fruit', required: true },
      () => undefined,
    )
    const control = select(root)
    expect(control.selectedIndex).toBe(-1)
    expect(control.validity.valueMissing).toBe(true)
    await userEvent.selectOptions(control, 'plum')
    await nextTick()
    expect(updates).toEqual(['plum'])
    expect(control.selectedIndex).toBe(-1)
  })

  test('an option a child component patches in place still shows the model chosen', async () => {
    const values = shallowRef(['a', 'c'])
    const Letters = defineComponent(
      () => () =>
        values.value.map((value, index) => h('option', { key: index, value }, `Letter ${String(index)}`)),
    )
    const screen = await render({
      render: () => h(TSelect, { modelValue: 'b', 'aria-label': 'Letter' }, { default: () => h(Letters) }),
    })
    const control = select(screen.container)
    expect(control.selectedIndex).toBe(-1)
    values.value = ['a', 'b']
    await nextTick()
    await nextTick()
    expect(control.value).toBe('b')
  })

  test('slotted options that arrive after the model, directly or from a child component, show it chosen', async () => {
    const letters = shallowRef<string[]>([])
    const Letters = defineComponent(
      () => () => letters.value.map((letter) => h('option', { value: letter }, letter)),
    )
    const screen = await render({
      render: () => [
        h(
          TSelect,
          { modelValue: 'b', 'aria-label': 'Direct' },
          {
            default: () => letters.value.map((letter) => h('option', { value: letter }, letter)),
          },
        ),
        h(TSelect, { modelValue: 'b', 'aria-label': 'Child' }, { default: () => h(Letters) }),
      ],
    })
    const [direct, child] = [...screen.container.querySelectorAll('select')]
    if (!direct || !child) throw new Error('Missing selects')
    letters.value = ['a', 'b']
    await nextTick()
    await nextTick()
    expect(direct.value).toBe('b')
    expect(child.value).toBe('b')
  })

  test('options that arrive after the model still show it chosen', async () => {
    const options = shallowRef<TSelectOption[]>([])
    const screen = await render({
      render: () => h(TSelect, { modelValue: 'plum', options: options.value, 'aria-label': 'Fruit' }),
    })
    expect(select(screen.container).selectedIndex).toBe(-1)
    options.value = fruits
    await nextTick()
    expect(select(screen.container).value).toBe('plum')
  })

  test('a parent that rejects or changes a choice wins', async () => {
    const rejecting = await renderBound(
      TSelect,
      { options: fruits, 'aria-label': 'Fruit' },
      'apple',
      undefined,
      () => 'apple',
    )
    await userEvent.selectOptions(select(rejecting.root), 'plum')
    expect(rejecting.updates).toEqual(['plum'])
    await nextTick()
    expect(select(rejecting.root).value).toBe('apple')
    cleanup()
    const changing = await renderBound(
      TSelect,
      { options: [...fruits, { value: 'fig', label: 'Fig' }], 'aria-label': 'Fruit' },
      'apple',
      undefined,
      () => 'fig',
    )
    await userEvent.selectOptions(select(changing.root), 'plum')
    await nextTick()
    expect(changing.model.value).toBe('fig')
    expect(select(changing.root).value).toBe('fig')
  })

  test('a disabled select takes no focus; attributes and classes of the app go on the select', async () => {
    const { root } = await renderBound(
      TSelect,
      {
        options: fruits,
        disabled: true,
        'aria-label': 'Fruit',
        name: 'fruit',
        class: 'w-auto',
        'data-x': 'y',
      },
      'apple',
    )
    const control = select(root)
    expect(control.disabled).toBe(true)
    expect(control.name).toBe('fruit')
    expect(control.className).toBe('form-select w-auto')
    expect(control.dataset['x']).toBe('y')
    await userEvent.tab()
    expect(document.activeElement).not.toBe(control)
  })

  test('without v-model it keeps its own choice', async () => {
    const screen = await render(TSelect, {
      props: { options: fruits, placeholder: 'Pick', 'aria-label': 'Fruit' },
    })
    const control = select(screen.container)
    expect(control.selectedIndex).toBe(0)
    await userEvent.selectOptions(control, 'plum')
    await nextTick()
    expect(control.value).toBe('plum')
  })
})

themed('select group', (theme) => {
  test('renders a labelled radio group of Tabler select group items', async () => {
    const { root } = await renderBound(TSelectGroup, { label: 'Language', options: languages }, 'js')
    const group = element(root, '[role="radiogroup"]')
    expect(group.parentElement).toBe(root)
    const heading = element(group, '.form-label')
    expect(heading.tagName).toBe('DIV')
    expect(heading.textContent.trim()).toBe('Language')
    expect(group.getAttribute('aria-labelledby')).toBe(heading.id)
    expect(heading.id).not.toBe('')
    const items = element(group, '.form-selectgroup')
    expect(items.className).toBe('form-selectgroup')
    expect([...group.children]).toEqual([heading, items])
    const labels = [...items.children]
    expect(labels.map((label) => label.className)).toEqual(Array(4).fill('form-selectgroup-item'))
    expect(labels.map((label) => label.tagName)).toEqual(Array(4).fill('LABEL'))
    const first = labels[0]
    if (!first) throw new Error('Missing item')
    expect([...first.children].map((child) => child.className)).toEqual([
      'form-selectgroup-input',
      'form-selectgroup-label',
    ])
    expect(inputs(root).map((radio) => radio.type)).toEqual(Array(4).fill('radio'))
    expect(inputs(root).map((radio) => radio.value)).toEqual(['html', 'css', 'js', 'php'])
    expect(inputs(root).map((radio) => radio.checked)).toEqual([false, false, true, false])
    expect(input(root, 1).disabled).toBe(true)
    expect(new Set(inputs(root).map((radio) => radio.name)).size).toBe(1)
    expect(input(root).name).not.toBe('')
    expect(
      [...root.querySelectorAll('.form-selectgroup-label')].map((label) => label.textContent.trim()),
    ).toEqual(['HTML', 'CSS', 'JavaScript', 'PHP'])
    expect(root.querySelector('.form-selectgroup-check')).toBeNull()
    expect(input(root).hasAttribute('aria-invalid')).toBe(false)
    expect(input(root).hasAttribute('required')).toBe(false)
    expectClassContract(root)
    await expectNoAxeViolations(root, checkedContrastOff(theme))
  })

  test('an unchecked group meets AA contrast in every variant', async () => {
    for (const variant of ['default', 'pills', 'boxes'] as const) {
      const screen = await render(TSelectGroup, { props: { label: 'Language', options: languages, variant } })
      await expectNoAxeViolations(screen.container)
      cleanup()
    }
  })

  test('a press writes the option value, and a parent change shows', async () => {
    const { root, model, updates } = await renderBound(
      TSelectGroup,
      { label: 'Language', options: languages },
      'html',
    )
    await userEvent.click(element(root, 'label:nth-child(4) .form-selectgroup-label'))
    expect(model.value).toBe('php')
    expect(updates).toEqual(['php'])
    expect(input(root, 3).checked).toBe(true)
    model.value = 'js'
    await nextTick()
    expect(inputs(root).map((radio) => radio.checked)).toEqual([false, false, true, false])
  })

  test('Tab enters on the checked radio, and arrow keys move and check, skipping disabled ones and wrapping', async () => {
    const { root, model } = await renderBound(TSelectGroup, { label: 'Language', options: languages }, 'html')
    await userEvent.tab()
    expect(document.activeElement).toBe(input(root, 0))
    await userEvent.keyboard('{ArrowRight}')
    expect(document.activeElement).toBe(input(root, 2))
    expect(model.value).toBe('js')
    await userEvent.keyboard('{ArrowDown}')
    expect(model.value).toBe('php')
    await userEvent.keyboard('{ArrowDown}')
    expect(model.value).toBe('html')
    await userEvent.keyboard('{ArrowUp}')
    expect(model.value).toBe('php')
  })

  test('Tab enters on the checked radio when it is not the first, and on the first enabled one when none is', async () => {
    const checked = await renderBound(TSelectGroup, { label: 'Language', options: languages }, 'php')
    await userEvent.tab()
    expect(document.activeElement).toBe(input(checked.root, 3))
    cleanup()
    const none = await renderBound(
      TSelectGroup,
      { label: 'Language', options: [{ value: 'asm', label: 'Assembly', disabled: true }, ...languages] },
      undefined,
    )
    await userEvent.tab()
    expect(document.activeElement).toBe(input(none.root, 1))
    await userEvent.keyboard(' ')
    expect(none.model.value).toBe('html')
  })

  test('multiple makes a labelled group of checkboxes whose v-model is an array in checked order', async () => {
    const { root, model, updates } = await renderBound(
      TSelectGroup,
      { label: 'Languages', options: languages, multiple: true, name: 'langs' },
      ['php'],
    )
    const group = element(root, '[role="group"]')
    expect(group.getAttribute('aria-labelledby')).toBe(element(group, '.form-label').id)
    expect(root.querySelector('[role="radiogroup"]')).toBeNull()
    expect(inputs(root).map((box) => box.type)).toEqual(Array(4).fill('checkbox'))
    expect(inputs(root).map((box) => box.name)).toEqual(Array(4).fill('langs'))
    expect(inputs(root).map((box) => box.checked)).toEqual([false, false, false, true])
    await userEvent.click(element(root, 'label:nth-child(1) .form-selectgroup-label'))
    expect(model.value).toEqual(['php', 'html'])
    await userEvent.click(element(root, 'label:nth-child(4) .form-selectgroup-label'))
    expect(model.value).toEqual(['html'])
    expect(updates).toHaveLength(2)
    expect(updates[0]).not.toBe(updates[1])
    model.value = ['js']
    await nextTick()
    expect(inputs(root).map((box) => box.checked)).toEqual([false, false, true, false])
    expectClassContract(root)
    await expectNoAxeViolations(root, checkedContrastOff(theme))
  })

  test('Tab moves through the enabled checkboxes and Space toggles one', async () => {
    const { root, model } = await renderBound(
      TSelectGroup,
      { label: 'Languages', options: languages, multiple: true },
      [],
    )
    await userEvent.tab()
    expect(document.activeElement).toBe(input(root, 0))
    await userEvent.tab()
    expect(document.activeElement).toBe(input(root, 2))
    await userEvent.keyboard(' ')
    expect(model.value).toEqual(['js'])
  })

  test('a model of the wrong shape reads as nothing chosen', async () => {
    const single = await renderBound(TSelectGroup, { label: 'Language', options: languages }, ['html'])
    expect(inputs(single.root).some((radio) => radio.checked)).toBe(false)
    cleanup()
    const many = await renderBound(
      TSelectGroup,
      { label: 'Languages', options: languages, multiple: true },
      'html',
    )
    expect(inputs(many.root).some((box) => box.checked)).toBe(false)
    await userEvent.click(element(many.root, 'label:nth-child(4) .form-selectgroup-label'))
    expect(many.model.value).toEqual(['php'])
  })

  test.each<[Record<string, unknown>, string]>([
    [{}, 'form-selectgroup'],
    [{ variant: 'pills' }, 'form-selectgroup form-selectgroup-pills'],
    [{ variant: 'boxes' }, 'form-selectgroup form-selectgroup-boxes'],
    [{ vertical: true }, 'form-selectgroup form-selectgroup-vertical d-flex'],
    [
      { variant: 'boxes', vertical: true },
      'form-selectgroup form-selectgroup-boxes form-selectgroup-vertical d-flex',
    ],
  ])('%o sets the classes %s', async (props, classes) => {
    const screen = await render(TSelectGroup, { props: { label: 'Language', options: languages, ...props } })
    expect(element(screen.container, '.form-selectgroup').className).toBe(classes)
    expectClassContract(screen.container)
  })

  test('boxes show a check mark, the title and the description', async () => {
    const { root } = await renderBound(
      TSelectGroup,
      { label: 'Language', options: languages, variant: 'boxes' },
      'js',
    )
    const item = element(root, 'label:nth-child(3)')
    expect(item.className).toBe('form-selectgroup-item flex-fill')
    const label = element(item, '.form-selectgroup-label')
    expect(label.className).toBe('form-selectgroup-label d-flex align-items-center p-3')
    expect(element(label, '.me-3 > .form-selectgroup-check').tagName).toBe('SPAN')
    const content = element(label, '.form-selectgroup-label-content')
    expect(element(content, '.form-selectgroup-title').textContent.trim()).toBe('JavaScript')
    expect(element(content, '.text-secondary').textContent.trim()).toBe('In the browser.')
    expect(
      element(root, 'label:nth-child(1) .form-selectgroup-label-content').querySelector('.text-secondary'),
    ).toBeNull()
    expectClassContract(root)
    await expectNoAxeViolations(root, contrastOff)
  })

  test('inside a field the group is described by it, every input shows the state, and required reaches radios only', async () => {
    const field = {
      hint: 'Pick the one you know best.',
      feedback: 'Pick a language to go on.',
      invalid: true,
      required: true,
    }
    const { root } = await renderBound(
      TSelectGroup,
      { label: 'Language', options: languages },
      undefined,
      field,
    )
    const group = element(root, '[role="radiogroup"]')
    expect(group.getAttribute('aria-describedby')).toBe(
      `${element(root, '.invalid-feedback').id} ${element(root, '.form-text').id}`,
    )
    expect(element(group, '.form-label').className).toBe('form-label required')
    expect(inputs(root).every((radio) => radio.required)).toBe(true)
    expect(inputs(root).every((radio) => radio.getAttribute('aria-invalid') === 'true')).toBe(true)
    expect(inputs(root).some((radio) => radio.hasAttribute('id'))).toBe(false)
    expectClassContract(root)
    await expectNoAxeViolations(root, theme === 'light' ? lightContrastOff : {})
    cleanup()
    const many = await renderBound(
      TSelectGroup,
      { label: 'Languages', options: languages, multiple: true },
      [],
      field,
    )
    expect(element(many.root, '.form-label').className).toBe('form-label required')
    expect(inputs(many.root).some((box) => box.required)).toBe(false)
    expect(inputs(many.root).every((box) => box.getAttribute('aria-invalid') === 'true')).toBe(true)
  })

  test('two radio groups get distinct names, and a name prop sets it', async () => {
    const screen = await render({
      render: () => [
        h(TSelectGroup, { label: 'One', options: languages }),
        h(TSelectGroup, { label: 'Two', options: languages }),
        h(TSelectGroup, { label: 'Three', options: languages, name: 'three' }),
      ],
    })
    const names = [...screen.container.querySelectorAll('[role="radiogroup"]')].map(
      (group) => group.querySelector('input')?.name,
    )
    expect(names[0]).not.toBe(names[1])
    expect(names[2]).toBe('three')
  })

  test('a disabled group disables every input; attributes and classes of the app go on the group', async () => {
    const { root } = await renderBound(
      TSelectGroup,
      { label: 'Language', options: languages, disabled: true, class: 'mb-3', 'data-x': 'y' },
      'html',
    )
    const group = element(root, '[role="radiogroup"]')
    expect(group.className).toBe('mb-3')
    expect(group.dataset['x']).toBe('y')
    expect(inputs(root).every((radio) => radio.disabled)).toBe(true)
    await userEvent.tab()
    expect(inputs(root)).not.toContain(document.activeElement)
  })

  test('a parent that rejects or changes a press wins, in either mode', async () => {
    const single = await renderBound(
      TSelectGroup,
      { label: 'Language', options: languages },
      'html',
      undefined,
      () => 'html',
    )
    await userEvent.click(element(single.root, 'label:nth-child(4) .form-selectgroup-label'))
    await nextTick()
    expect(single.updates).toEqual(['php'])
    expect(inputs(single.root).map((radio) => radio.checked)).toEqual([true, false, false, false])
    cleanup()
    const many = await renderBound(
      TSelectGroup,
      { label: 'Languages', options: languages, multiple: true },
      ['html'],
      undefined,
      () => ['js'],
    )
    await userEvent.click(element(many.root, 'label:nth-child(4) .form-selectgroup-label'))
    await nextTick()
    expect(many.model.value).toEqual(['js'])
    expect(inputs(many.root).map((box) => box.checked)).toEqual([false, false, true, false])
  })

  test('a checkbox group keeps values that match no option', async () => {
    const { root, model } = await renderBound(
      TSelectGroup,
      { label: 'Languages', options: languages, multiple: true },
      ['go', 'html'],
    )
    await userEvent.click(element(root, 'label:nth-child(4) .form-selectgroup-label'))
    expect(model.value).toEqual(['go', 'html', 'php'])
  })

  test('its own valid state adds no class Tabler lacks, and its own invalid state marks every input', async () => {
    const valid = await render(TSelectGroup, {
      props: { label: 'Language', options: languages, valid: true },
    })
    expect(inputs(valid.container).map((radio) => radio.className)).toEqual(
      Array(4).fill('form-selectgroup-input'),
    )
    expect(inputs(valid.container).some((radio) => radio.hasAttribute('aria-invalid'))).toBe(false)
    cleanup()
    const invalid = await render(TSelectGroup, {
      props: { label: 'Language', options: languages, invalid: true },
    })
    expect(inputs(invalid.container).every((radio) => radio.getAttribute('aria-invalid') === 'true')).toBe(
      true,
    )
    expectClassContract(invalid.container)
  })

  test('without v-model it keeps its own state', async () => {
    const screen = await render(TSelectGroup, { props: { label: 'Language', options: languages } })
    await userEvent.click(element(screen.container, 'label:nth-child(4) .form-selectgroup-label'))
    await nextTick()
    expect(input(screen.container, 3).checked).toBe(true)
    cleanup()
    const many = await render(TSelectGroup, {
      props: { label: 'Languages', options: languages, multiple: true },
    })
    await userEvent.click(element(many.container, 'label:nth-child(1) .form-selectgroup-label'))
    await userEvent.click(element(many.container, 'label:nth-child(4) .form-selectgroup-label'))
    await nextTick()
    expect(inputs(many.container).map((box) => box.checked)).toEqual([true, false, false, true])
  })
})
