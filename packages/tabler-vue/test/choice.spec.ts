import { userEvent } from 'vitest/browser'
import { afterEach, beforeEach, describe, expect, test } from 'vitest'
import { cleanup, render } from 'vitest-browser-vue'
import { h, nextTick, ref, shallowRef, type Component } from 'vue'
import { TCheck, TFormField, TRadio, TSwitch, type TChoiceOption } from '../src/index'
import { expectNoAxeViolations } from './support/axe'
import { expectClassContract } from './support/class-contract'

function element(root: ParentNode, selector: string): HTMLElement {
  const found = root.querySelector<HTMLElement>(selector)
  if (!found) throw new Error(`Missing ${selector}`)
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
// Tabler's invalid and valid text colours fall under AA in the light theme (see the form field's docs page); the dark
// theme keeps every rule on.
const lightContrastOff = { rules: { 'color-contrast': { enabled: false } } }

const toppings: TChoiceOption[] = [
  { value: 'cheese', label: 'Cheese' },
  { value: 'olives', label: 'Olives', description: 'Green and black.' },
  { value: 'onion', label: 'Onion', disabled: true },
]
const sizes: TChoiceOption[] = [
  { value: 'sm', label: 'Small' },
  { value: 'md', label: 'Medium', disabled: true },
  { value: 'lg', label: 'Large' },
  { value: 'xl', label: 'Extra large' },
]

// A control bound to a parent ref as `v-model` binds it, optionally inside a field.
async function renderBound(
  component: Component,
  props: Record<string, unknown>,
  initial: unknown,
  field?: Record<string, unknown>,
) {
  const model = shallowRef<unknown>(initial)
  const updates: unknown[] = []
  const control = () =>
    h(component, {
      modelValue: model.value,
      'onUpdate:modelValue': (value: unknown) => {
        updates.push(value)
        model.value = value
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

themed('check', (theme) => {
  test('renders Tabler check markup: the input inside its label, then the label text and description', async () => {
    const { root } = await renderBound(
      TCheck,
      { label: 'Remember me', description: 'On this device only.' },
      false,
    )
    const label = element(root, 'label')
    expect(label.parentElement).toBe(root)
    expect(label.className).toBe('form-check')
    expect(label.hasAttribute('style')).toBe(false)
    const box = input(root)
    expect([...label.children].map((child) => child.className)).toEqual([
      'form-check-input',
      'form-check-label',
      'form-check-description',
    ])
    expect(box.type).toBe('checkbox')
    expect(box.checked).toBe(false)
    expect(element(label, '.form-check-label').textContent.trim()).toBe('Remember me')
    expect(element(label, '.form-check-description').textContent.trim()).toBe('On this device only.')
    expect(box.hasAttribute('id')).toBe(false)
    expect(box.hasAttribute('aria-invalid')).toBe(false)
    expectClassContract(root)
    await expectNoAxeViolations(root)
  })

  test('a press and Space write a boolean v-model, and a parent change shows in the box', async () => {
    const { root, model, updates } = await renderBound(TCheck, { label: 'Agree' }, false)
    const box = input(root)
    await userEvent.click(element(root, '.form-check-label'))
    expect(model.value).toBe(true)
    expect(box.checked).toBe(true)
    box.focus()
    await userEvent.keyboard(' ')
    expect(model.value).toBe(false)
    expect(updates).toEqual([true, false])
    model.value = true
    await nextTick()
    expect(box.checked).toBe(true)
  })

  test('a missing v-model renders an unchecked box; only true checks one, and a press writes true', async () => {
    const screen = await render(TCheck, { props: { label: 'Alone' } })
    expect(input(screen.container).checked).toBe(false)
    cleanup()
    const { root, model } = await renderBound(TCheck, { label: 'One' }, ['one'])
    expect(input(root).checked).toBe(false)
    await userEvent.click(input(root))
    expect(model.value).toBe(true)
  })

  test.each<[Record<string, unknown>, string, string]>([
    [{}, 'form-check', 'form-check-input'],
    [{ inline: true }, 'form-check form-check-inline', 'form-check-input'],
    [{ invalid: true }, 'form-check', 'form-check-input is-invalid'],
    [{ valid: true }, 'form-check', 'form-check-input is-valid'],
    [{ invalid: true, valid: true }, 'form-check', 'form-check-input is-invalid'],
  ])('%o sets the classes %s and %s', async (props, rootClass, inputClass) => {
    const screen = await render(TCheck, { props: { label: 'Box', ...props } })
    expect(element(screen.container, 'label').className).toBe(rootClass)
    expect(input(screen.container).className).toBe(inputClass)
    expect(input(screen.container).getAttribute('aria-invalid')).toBe(
      props['invalid'] === true ? 'true' : null,
    )
    expectClassContract(screen.container)
  })

  test('inside a field it takes the field id, description, required flag and state', async () => {
    const { root } = await renderBound(TCheck, { label: 'I accept the terms' }, false, {
      hint: 'You can read them first.',
      feedback: 'Accept the terms to go on.',
      invalid: true,
      required: true,
    })
    const box = input(root)
    expect(box.id).not.toBe('')
    expect(box.required).toBe(true)
    expect(element(root, '.form-check-label').className).toBe('form-check-label required')
    expect(box.className).toBe('form-check-input is-invalid')
    expect(box.getAttribute('aria-invalid')).toBe('true')
    expect(box.getAttribute('aria-describedby')).toBe(
      `${element(root, '.invalid-feedback').id} ${element(root, '.form-text').id}`,
    )
    expectClassContract(root)
    await expectNoAxeViolations(root, theme === 'light' ? lightContrastOff : {})
  })

  test('class and style go on the label; other attributes, an own id included, go on the input', async () => {
    const { root } = await renderBound(
      TCheck,
      {
        label: 'Box',
        class: 'mb-0',
        style: 'color: red',
        'data-x': 'y',
        value: 'on-value',
        name: 'box',
        id: 'own',
      },
      false,
      { label: 'Field' },
    )
    const label = element(root, 'label.form-check')
    expect(label.className).toBe('form-check mb-0')
    expect(label.style.color).toBe('red')
    expect(label.hasAttribute('data-x')).toBe(false)
    const box = input(root)
    expect(box.dataset['x']).toBe('y')
    expect(box.value).toBe('on-value')
    expect(box.name).toBe('box')
    expect(box.id).toBe('own')
    expect(element(root, '.form-check-label').className).toBe('form-check-label')
    expect(box.hasAttribute('class')).toBe(true)
    expect(box.className).toBe('form-check-input')
  })

  test('the default slot holds the label content', async () => {
    const screen = await render({
      render: () =>
        h(TCheck, null, {
          default: () => [h('span', 'I agree to the '), h('a', { href: '#terms' }, 'terms')],
        }),
    })
    expect(element(screen.container, '.form-check-label').innerHTML).toBe(
      '<span>I agree to the </span><a href="#terms">terms</a>',
    )
  })

  test('a check with no label and no slot renders no label text', async () => {
    const screen = await render(TCheck, { attrs: { 'aria-label': 'Select row' } })
    expect(screen.container.querySelector('.form-check-label')).toBeNull()
    expect(input(screen.container).getAttribute('aria-label')).toBe('Select row')
    await expectNoAxeViolations(screen.container)
  })

  test('a disabled check takes no press and no focus', async () => {
    const { root, model } = await renderBound(TCheck, { label: 'Off', disabled: true }, false)
    expect(input(root).disabled).toBe(true)
    await userEvent.click(element(root, '.form-check-label'), { force: true })
    expect(model.value).toBe(false)
    input(root).focus()
    expect(document.activeElement).not.toBe(input(root))
  })
})

themed('check group', (theme) => {
  test('renders a labelled group of Tabler checks', async () => {
    const { root } = await renderBound(TCheck, { label: 'Toppings', options: toppings }, ['olives'])
    const group = element(root, '[role="group"]')
    expect(group.parentElement).toBe(root)
    const heading = element(group, '.form-label')
    expect(heading.tagName).toBe('DIV')
    expect(heading.className).toBe('form-label')
    expect(heading.textContent.trim()).toBe('Toppings')
    expect(group.getAttribute('aria-labelledby')).toBe(heading.id)
    expect(heading.id).not.toBe('')
    const labels = [...group.querySelectorAll('label')]
    expect(labels.map((label) => label.className)).toEqual(['form-check', 'form-check', 'form-check'])
    expect(labels.map((label) => element(label, '.form-check-label').textContent.trim())).toEqual([
      'Cheese',
      'Olives',
      'Onion',
    ])
    expect(element(labels[1] ?? group, '.form-check-description').textContent.trim()).toBe('Green and black.')
    expect(labels[0]?.querySelector('.form-check-description')).toBeNull()
    expect(inputs(root).map((box) => [box.type, box.value, box.checked, box.disabled])).toEqual([
      ['checkbox', 'cheese', false, false],
      ['checkbox', 'olives', true, false],
      ['checkbox', 'onion', false, true],
    ])
    expect(inputs(root).some((box) => box.hasAttribute('id'))).toBe(false)
    expectClassContract(root)
    await expectNoAxeViolations(root)
  })

  test('checking and unchecking write a new array, and a parent change shows', async () => {
    const initial = ['olives']
    const { root, model, updates } = await renderBound(
      TCheck,
      { label: 'Toppings', options: toppings },
      initial,
    )
    await userEvent.click(input(root, 0))
    expect(model.value).toEqual(['olives', 'cheese'])
    await userEvent.click(input(root, 1))
    expect(model.value).toEqual(['cheese'])
    expect(updates).toEqual([['olives', 'cheese'], ['cheese']])
    expect(initial).toEqual(['olives'])
    // Playwright waits for a disabled control to be enabled; a forced press shows the browser ignores it.
    await userEvent.click(input(root, 2), { force: true })
    expect(model.value).toEqual(['cheese'])
    model.value = ['onion', 'olives']
    await nextTick()
    expect(inputs(root).map((box) => box.checked)).toEqual([false, true, true])
  })

  test('a model that is not an array reads as none checked, and a press starts a new array', async () => {
    const { root, model } = await renderBound(TCheck, { label: 'Toppings', options: toppings }, true)
    expect(inputs(root).map((box) => box.checked)).toEqual([false, false, false])
    await userEvent.click(input(root, 0))
    expect(model.value).toEqual(['cheese'])
  })

  test('Tab moves through the enabled checks and Space toggles one', async () => {
    const { root, model } = await renderBound(TCheck, { label: 'Toppings', options: toppings }, [])
    const before = document.createElement('button')
    before.textContent = 'before'
    root.prepend(before)
    before.focus()
    await userEvent.tab()
    expect(document.activeElement).toBe(input(root, 0))
    await userEvent.tab()
    expect(document.activeElement).toBe(input(root, 1))
    await userEvent.keyboard(' ')
    expect(model.value).toEqual(['olives'])
  })

  test('inside a field the group is described by it, each box shows the state, and required marks the label only', async () => {
    const { root } = await renderBound(
      TCheck,
      { label: 'Toppings', options: toppings, name: 'toppings', inline: true },
      [],
      { hint: 'Pick any.', feedback: 'Pick at least one.', invalid: true, required: true },
    )
    const group = element(root, '[role="group"]')
    expect(group.getAttribute('aria-describedby')).toBe(
      `${element(root, '.invalid-feedback').id} ${element(root, '.form-text').id}`,
    )
    expect(element(group, '.form-label').className).toBe('form-label required')
    expect([...group.querySelectorAll('label')].map((label) => label.className)).toEqual([
      'form-check form-check-inline',
      'form-check form-check-inline',
      'form-check form-check-inline',
    ])
    for (const box of inputs(root)) {
      expect(box.className).toBe('form-check-input is-invalid')
      expect(box.getAttribute('aria-invalid')).toBe('true')
      expect(box.required).toBe(false)
      expect(box.name).toBe('toppings')
    }
    expectClassContract(root)
    await expectNoAxeViolations(root, theme === 'light' ? lightContrastOff : {})
  })

  test('a disabled group disables every box; its attributes go on the group', async () => {
    const { root, model } = await renderBound(
      TCheck,
      { label: 'Toppings', options: toppings, disabled: true, valid: true, 'data-x': 'y', class: 'mb-2' },
      [],
    )
    const group = element(root, '[role="group"]')
    expect(group.dataset['x']).toBe('y')
    expect(group.className).toBe('mb-2')
    expect(inputs(root).every((box) => box.disabled)).toBe(true)
    expect(inputs(root).every((box) => box.className === 'form-check-input is-valid')).toBe(true)
    await userEvent.click(element(root, '.form-check-label'), { force: true })
    expect(model.value).toEqual([])
  })

  test('a group with no label has no heading and no aria-labelledby', async () => {
    const screen = await render(TCheck, { props: { options: toppings }, attrs: { 'aria-label': 'Toppings' } })
    const group = element(screen.container, '[role="group"]')
    expect(group.querySelector('.form-label')).toBeNull()
    expect(group.hasAttribute('aria-labelledby')).toBe(false)
    expect(group.getAttribute('aria-label')).toBe('Toppings')
  })
})

themed('radio group', (theme) => {
  test('renders a labelled radio group of Tabler checks', async () => {
    const { root } = await renderBound(TRadio, { label: 'Size', options: sizes }, 'lg')
    const group = element(root, '[role="radiogroup"]')
    expect(group.parentElement).toBe(root)
    const heading = element(group, '.form-label')
    expect(heading.className).toBe('form-label')
    expect(heading.textContent.trim()).toBe('Size')
    expect(group.getAttribute('aria-labelledby')).toBe(heading.id)
    expect([...group.querySelectorAll('label')].every((label) => label.className === 'form-check')).toBe(true)
    expect(inputs(root).map((radio) => [radio.type, radio.value, radio.checked, radio.disabled])).toEqual([
      ['radio', 'sm', false, false],
      ['radio', 'md', false, true],
      ['radio', 'lg', true, false],
      ['radio', 'xl', false, false],
    ])
    const names = new Set(inputs(root).map((radio) => radio.name))
    expect(names.size).toBe(1)
    expect([...names][0]).not.toBe('')
    expectClassContract(root)
    await expectNoAxeViolations(root)
  })

  test('a press writes the option value, and a parent change shows', async () => {
    const { root, model, updates } = await renderBound(TRadio, { label: 'Size', options: sizes }, undefined)
    expect(inputs(root).some((radio) => radio.checked)).toBe(false)
    await userEvent.click(element(root, 'label:nth-of-type(1) .form-check-label'))
    expect(model.value).toBe('sm')
    await userEvent.click(input(root, 3))
    expect(model.value).toBe('xl')
    await userEvent.click(input(root, 3))
    expect(updates).toEqual(['sm', 'xl'])
    model.value = 'lg'
    await nextTick()
    expect(inputs(root).map((radio) => radio.checked)).toEqual([false, false, true, false])
  })

  test('Tab enters on the checked radio, and arrow keys move and check, skipping disabled ones and wrapping', async () => {
    const { root, model } = await renderBound(TRadio, { label: 'Size', options: sizes }, 'sm')
    const before = document.createElement('button')
    before.textContent = 'before'
    root.prepend(before)
    model.value = 'lg'
    await nextTick()
    before.focus()
    await userEvent.tab()
    expect(document.activeElement).toBe(input(root, 2))
    await userEvent.keyboard('{ArrowDown}')
    expect(document.activeElement).toBe(input(root, 3))
    expect(model.value).toBe('xl')
    await userEvent.keyboard('{ArrowDown}')
    expect(model.value).toBe('sm')
    await userEvent.keyboard('{ArrowDown}')
    expect(document.activeElement).toBe(input(root, 2))
    expect(model.value).toBe('lg')
    await userEvent.keyboard('{ArrowUp}')
    expect(model.value).toBe('sm')
  })

  test('with nothing checked, Tab enters on the first enabled radio and Space checks it', async () => {
    const { root, model } = await renderBound(TRadio, { label: 'Size', options: sizes }, undefined)
    const before = document.createElement('button')
    before.textContent = 'before'
    root.prepend(before)
    before.focus()
    await userEvent.tab()
    expect(document.activeElement).toBe(input(root, 0))
    await userEvent.keyboard(' ')
    expect(model.value).toBe('sm')
  })

  test('two groups get distinct names, and a name prop sets it', async () => {
    const screen = await render({
      render: () => [
        h(TRadio, { label: 'One', options: sizes }),
        h(TRadio, { label: 'Two', options: sizes }),
        h(TRadio, { label: 'Three', options: sizes, name: 'size' }),
      ],
    })
    const groups = [...screen.container.querySelectorAll('[role="radiogroup"]')]
    const names = groups.map((group) => input(group).name)
    expect(new Set(names).size).toBe(3)
    expect(names[2]).toBe('size')
    const headings = groups.map((group) => element(group, '.form-label').id)
    expect(new Set(headings).size).toBe(3)
  })

  test('inside a field the group is described by it, and required and the state reach every radio', async () => {
    const { root } = await renderBound(TRadio, { label: 'Size', options: sizes, inline: true }, undefined, {
      hint: 'Pick one.',
      feedback: 'Pick a size.',
      invalid: true,
      required: true,
    })
    const group = element(root, '[role="radiogroup"]')
    expect(group.getAttribute('aria-describedby')).toBe(
      `${element(root, '.invalid-feedback').id} ${element(root, '.form-text').id}`,
    )
    expect(element(group, '.form-label').className).toBe('form-label required')
    for (const radio of inputs(root)) {
      expect(radio.required).toBe(true)
      expect(radio.className).toBe('form-check-input is-invalid')
      expect(radio.getAttribute('aria-invalid')).toBe('true')
    }
    expect(
      [...group.querySelectorAll('label')].every(
        (label) => label.className === 'form-check form-check-inline',
      ),
    ).toBe(true)
    expectClassContract(root)
    await expectNoAxeViolations(root, theme === 'light' ? lightContrastOff : {})
  })

  test('its own valid state, a disabled group, and attributes on the group', async () => {
    const { root, model } = await renderBound(
      TRadio,
      { label: 'Size', options: sizes, valid: true, disabled: true, 'data-x': 'y' },
      undefined,
    )
    expect(element(root, '[role="radiogroup"]').dataset['x']).toBe('y')
    expect(
      inputs(root).every((radio) => radio.disabled && radio.className === 'form-check-input is-valid'),
    ).toBe(true)
    expect(inputs(root).some((radio) => radio.hasAttribute('aria-invalid'))).toBe(false)
    await userEvent.click(element(root, '.form-check-label'), { force: true })
    expect(model.value).toBeUndefined()
  })
})

themed('switch', (theme) => {
  test('renders Tabler switch markup with the switch role', async () => {
    const { root } = await renderBound(TSwitch, { label: 'Notifications', description: 'Email only.' }, true)
    const label = element(root, 'label')
    expect(label.parentElement).toBe(root)
    expect(label.className).toBe('form-check form-switch')
    expect(label.hasAttribute('style')).toBe(false)
    const toggle = input(root)
    expect(toggle.type).toBe('checkbox')
    expect(toggle.getAttribute('role')).toBe('switch')
    expect(toggle.checked).toBe(true)
    expect([...label.children].map((child) => child.className)).toEqual([
      'form-check-input',
      'form-check-label',
      'form-check-description',
    ])
    expectClassContract(root)
    await expectNoAxeViolations(root)
  })

  test('a press and Space write v-model, and a parent change shows', async () => {
    const { root, model, updates } = await renderBound(TSwitch, { label: 'Wifi' }, false)
    const toggle = input(root)
    await userEvent.click(element(root, '.form-check-label'))
    expect(model.value).toBe(true)
    toggle.focus()
    await userEvent.keyboard(' ')
    expect(model.value).toBe(false)
    expect(updates).toEqual([true, false])
    model.value = true
    await nextTick()
    expect(toggle.checked).toBe(true)
  })

  test.each<[Record<string, unknown>, string, string]>([
    [{ inline: true }, 'form-check form-switch form-check-inline', 'form-check-input'],
    [{ invalid: true }, 'form-check form-switch', 'form-check-input is-invalid'],
    [{ valid: true }, 'form-check form-switch', 'form-check-input is-valid'],
    [{ invalid: true, valid: true }, 'form-check form-switch', 'form-check-input is-invalid'],
  ])('%o sets the classes %s and %s', async (props, rootClass, inputClass) => {
    const screen = await render(TSwitch, { props: { label: 'Wifi', ...props } })
    expect(element(screen.container, 'label').className).toBe(rootClass)
    expect(input(screen.container).className).toBe(inputClass)
    expect(input(screen.container).getAttribute('aria-invalid')).toBe(
      props['invalid'] === true ? 'true' : null,
    )
    expectClassContract(screen.container)
  })

  test('inside a field it takes the field id, description, required flag and state; attributes split', async () => {
    const { root } = await renderBound(TSwitch, { label: 'Wifi', class: 'mb-0', name: 'wifi' }, false, {
      hint: 'Saves power when off.',
      feedback: 'Fine.',
      valid: true,
      required: true,
    })
    const toggle = input(root)
    expect(toggle.id).not.toBe('')
    expect(toggle.required).toBe(true)
    expect(element(root, '.form-check-label').className).toBe('form-check-label required')
    expect(toggle.name).toBe('wifi')
    expect(toggle.className).toBe('form-check-input is-valid')
    expect(toggle.getAttribute('aria-describedby')).toBe(
      `${element(root, '.valid-feedback').id} ${element(root, '.form-text').id}`,
    )
    expect(element(root, 'label.form-check').className).toBe('form-check form-switch mb-0')
    expectClassContract(root)
    await expectNoAxeViolations(root, theme === 'light' ? lightContrastOff : {})
  })

  test('a disabled switch takes no press; the default slot holds the label content', async () => {
    const model = ref(false)
    const screen = await render({
      render: () =>
        h(
          TSwitch,
          {
            modelValue: model.value,
            'onUpdate:modelValue': (value: boolean | undefined) => (model.value = value === true),
            disabled: true,
          },
          { default: () => h('strong', 'Dark mode') },
        ),
    })
    expect(element(screen.container, '.form-check-label').innerHTML).toBe('<strong>Dark mode</strong>')
    await userEvent.click(element(screen.container, '.form-check-label'), { force: true })
    expect(model.value).toBe(false)
    expect(input(screen.container).disabled).toBe(true)
  })
})

themed('choice', () => {
  // A parent that keeps its model when a press asks to change it: the inputs must go back to what the model says.
  async function renderRejecting(component: Component, props: Record<string, unknown>, value: unknown) {
    const asked: unknown[] = []
    const screen = await render({
      render: () =>
        h(component, {
          modelValue: value,
          'onUpdate:modelValue': (next: unknown) => asked.push(next),
          ...props,
        }),
    })
    return { root: screen.container, asked }
  }

  test('a check, a switch, a check group and a radio group follow a parent that rejects a press', async () => {
    const check = await renderRejecting(TCheck, { label: 'Check' }, false)
    await userEvent.click(input(check.root))
    await nextTick()
    expect(check.asked).toEqual([true])
    expect(input(check.root).checked).toBe(false)
    cleanup()

    const toggle = await renderRejecting(TSwitch, { label: 'Switch' }, true)
    await userEvent.click(input(toggle.root))
    await nextTick()
    expect(toggle.asked).toEqual([false])
    expect(input(toggle.root).checked).toBe(true)
    cleanup()

    const group = await renderRejecting(TCheck, { label: 'Toppings', options: toppings }, ['olives'])
    await userEvent.click(input(group.root, 1))
    await userEvent.click(input(group.root, 0))
    await nextTick()
    expect(group.asked).toEqual([[], ['olives', 'cheese']])
    expect(inputs(group.root).map((box) => box.checked)).toEqual([false, true, false])
    cleanup()

    const radios = await renderRejecting(TRadio, { label: 'Size', options: sizes }, 'lg')
    await userEvent.click(input(radios.root, 3))
    await nextTick()
    expect(radios.asked).toEqual(['xl'])
    expect(inputs(radios.root).map((radio) => radio.checked)).toEqual([false, false, true, false])
  })

  test('a group follows a parent that changes a press, and keeps values that match no option', async () => {
    const model = shallowRef<readonly string[]>([])
    const screen = await render({
      render: () =>
        h(TCheck, {
          label: 'Toppings',
          options: toppings,
          modelValue: model.value,
          // The parent answers any press with its own choice.
          'onUpdate:modelValue': () => (model.value = ['onion']),
        }),
    })
    await userEvent.click(input(screen.container, 0))
    await nextTick()
    expect(model.value).toEqual(['onion'])
    expect(inputs(screen.container).map((box) => box.checked)).toEqual([false, false, true])
    cleanup()

    const kept = await renderBound(TCheck, { label: 'Toppings', options: toppings }, ['gone'])
    await userEvent.click(input(kept.root, 0))
    expect(kept.model.value).toEqual(['gone', 'cheese'])
  })

  test('without v-model each keeps its own state', async () => {
    const screen = await render({
      render: () => [
        h(TCheck, { label: 'Check' }),
        h(TSwitch, { label: 'Switch' }),
        h(TCheck, { label: 'Toppings', options: toppings }),
        h(TRadio, { label: 'Size', options: sizes }),
      ],
    })
    const root = screen.container
    await userEvent.click(input(root, 0))
    await userEvent.click(input(root, 1))
    await userEvent.click(input(root, 2))
    await userEvent.click(input(root, 3))
    await userEvent.click(input(root, 5))
    await userEvent.click(input(root, 8))
    await nextTick()
    expect(inputs(root).map((box) => box.checked)).toEqual([
      true,
      true,
      true,
      true,
      false,
      false,
      false,
      false,
      true,
    ])
    await userEvent.click(input(root, 0))
    await userEvent.click(input(root, 2))
    await nextTick()
    expect(
      inputs(root)
        .slice(0, 5)
        .map((box) => box.checked),
    ).toEqual([false, true, false, true, false])
  })

  test('an own aria-describedby replaces the field description on a check; an own id goes on a switch input', async () => {
    const screen = await render({
      render: () => [
        h(
          TFormField,
          { hint: 'A hint.' },
          { default: () => h(TCheck, { label: 'Check', 'aria-describedby': 'elsewhere' }) },
        ),
        h(
          TFormField,
          { hint: 'A hint.' },
          { default: () => h(TSwitch, { label: 'Switch', id: 'own-switch' }) },
        ),
      ],
    })
    expect(input(screen.container, 0).getAttribute('aria-describedby')).toBe('elsewhere')
    expect(input(screen.container, 1).id).toBe('own-switch')
    expect(element(screen.container, 'label.form-switch').hasAttribute('id')).toBe(false)
  })
})
