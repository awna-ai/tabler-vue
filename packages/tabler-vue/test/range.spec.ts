import { userEvent } from 'vitest/browser'
import { afterEach, beforeEach, describe, expect, test } from 'vitest'
import { cleanup, render } from 'vitest-browser-vue'
import { h, nextTick, shallowRef } from 'vue'
import { TFormField, TRange } from '../src/index'
import { expectNoAxeViolations } from './support/axe'
import { expectClassContract } from './support/class-contract'

function element(root: ParentNode, selector: string): HTMLElement {
  const found = root.querySelector<HTMLElement>(selector)
  if (!found) throw new Error(`Missing ${selector}`)
  return found
}
function range(root: ParentNode): HTMLInputElement {
  const found = root.querySelector('input')
  if (!found) throw new Error('Missing input')
  return found
}
// Tabler's invalid and valid text colours fall under AA in the light theme (see the form field's docs page); the dark
// theme keeps every rule on.
const lightContrastOff = { rules: { 'color-contrast': { enabled: false } } }

// A range bound to a parent ref as `v-model` binds it, optionally inside a field. `accept` lets the parent take,
// change or reject each write.
async function renderBound(
  props: Record<string, unknown>,
  initial: number | undefined,
  field?: Record<string, unknown>,
  accept: (value: number | undefined) => number | undefined = (value) => value,
) {
  const model = shallowRef<number | undefined>(initial)
  const updates: (number | undefined)[] = []
  const control = () =>
    h(TRange, {
      modelValue: model.value,
      'onUpdate:modelValue': (value: number | undefined) => {
        updates.push(value)
        model.value = accept(value)
      },
      ...(field ? {} : { 'aria-label': 'Volume' }),
      ...props,
    })
  const screen = await render({
    render: () => (field ? h(TFormField, field, { default: control }) : control()),
  })
  return { screen, model, updates, root: screen.container }
}

// Sets the range's value as a drag would, then fires the browser's `input` and `change` events.
function slide(control: HTMLInputElement, value: string): void {
  control.value = value
  control.dispatchEvent(new Event('input', { bubbles: true }))
  control.dispatchEvent(new Event('change', { bubbles: true }))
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

themed('range', (theme) => {
  test('renders a Tabler range at its model, with min, max and step', async () => {
    const { root } = await renderBound({ min: 0, max: 50, step: 5 }, 20)
    const control = range(root)
    expect(control.parentElement).toBe(root)
    expect(control.type).toBe('range')
    expect(control.className).toBe('form-range')
    expect(control.value).toBe('20')
    expect(control.min).toBe('0')
    expect(control.max).toBe('50')
    expect(control.step).toBe('5')
    expect(control.hasAttribute('id')).toBe(false)
    expect(control.hasAttribute('aria-invalid')).toBe(false)
    expect(control.hasAttribute('required')).toBe(false)
    expect(control.getAttribute('aria-label')).toBe('Volume')
    expectClassContract(root)
    await expectNoAxeViolations(root)
  })

  test('with no min, max or step it uses the browser defaults, and an empty model shows the middle', async () => {
    const { root, updates } = await renderBound({}, undefined)
    const control = range(root)
    expect(control.hasAttribute('min')).toBe(false)
    expect(control.hasAttribute('max')).toBe(false)
    expect(control.hasAttribute('step')).toBe(false)
    expect(control.hasAttribute('value')).toBe(false)
    expect(control.value).toBe('50')
    expect(updates).toEqual([])
  })

  test('step "any" is passed through', async () => {
    const { root, model } = await renderBound({ min: 0, max: 1, step: 'any' }, 0.5)
    expect(range(root).step).toBe('any')
    slide(range(root), '0.337')
    expect(model.value).toBe(0.337)
  })

  test('sliding writes a number to v-model, and a parent change shows', async () => {
    const { root, model, updates } = await renderBound({ min: 0, max: 10 }, 2)
    slide(range(root), '7')
    expect(model.value).toBe(7)
    expect(typeof model.value).toBe('number')
    expect(updates).toEqual([7])
    model.value = 3
    await nextTick()
    expect(range(root).value).toBe('3')
  })

  test('the keyboard moves it by its step, and Home and End go to its ends', async () => {
    const { root, model } = await renderBound({ min: 0, max: 20, step: 5 }, 10)
    await userEvent.tab()
    expect(document.activeElement).toBe(range(root))
    await userEvent.keyboard('{ArrowRight}')
    expect(model.value).toBe(15)
    await userEvent.keyboard('{ArrowLeft}{ArrowLeft}')
    expect(model.value).toBe(5)
    await userEvent.keyboard('{End}')
    expect(model.value).toBe(20)
    await userEvent.keyboard('{Home}')
    expect(model.value).toBe(0)
    expect(range(root).value).toBe('0')
  })

  test('a parent that rejects a move keeps the range on its model', async () => {
    const { root, model, updates } = await renderBound({ min: 0, max: 10 }, 4, undefined, () => 4)
    slide(range(root), '9')
    expect(updates).toEqual([9])
    await nextTick()
    expect(model.value).toBe(4)
    expect(range(root).value).toBe('4')
  })

  test('a parent that changes a move shows its own value', async () => {
    const { root, model } = await renderBound({ min: 0, max: 10 }, 4, undefined, (value) =>
      value === undefined ? value : Math.min(value, 6),
    )
    slide(range(root), '9')
    await nextTick()
    expect(model.value).toBe(6)
    expect(range(root).value).toBe('6')
  })

  test('a parent that keeps an empty model sends the range back to its middle', async () => {
    const { root } = await renderBound({ min: 0, max: 10 }, undefined, undefined, () => undefined)
    slide(range(root), '9')
    await nextTick()
    expect(range(root).value).toBe('5')
  })

  // Each case starts at its first bounds and model, then applies each later step in one tick and reads what shows.
  // Vue patches props in template order (value before the bounds) unless attributes fall through, so each case runs
  // with no fall-through attribute (named by a field's label) and with an `aria-label`.
  type Bounds = { min?: number; max?: number; step?: number }
  type Step = { bounds: Bounds; model?: number | undefined; shows: string }
  const boundCases: [string, number | undefined, Step[]][] = [
    [
      'a model outside new bounds shows clamped, then again once they allow it',
      8,
      [
        { bounds: { min: 0, max: 10 }, shows: '8' },
        { bounds: { min: 0, max: 5 }, shows: '5' },
        { bounds: { min: 0, max: 10 }, shows: '8' },
      ],
    ],
    [
      'a raised min, then lowered again',
      2,
      [
        { bounds: { min: 0, max: 10 }, shows: '2' },
        { bounds: { min: 5, max: 10 }, shows: '5' },
        { bounds: { min: 0, max: 10 }, shows: '2' },
      ],
    ],
    [
      'a finer step shows a model the coarser one could not',
      7,
      [
        { bounds: { min: 0, max: 20, step: 5 }, shows: '5' },
        { bounds: { min: 0, max: 20, step: 1 }, shows: '7' },
      ],
    ],
    [
      'a new model and new bounds in one tick',
      3,
      [
        { bounds: { min: 0, max: 10 }, shows: '3' },
        { bounds: { min: 0, max: 20 }, model: 15, shows: '15' },
      ],
    ],
    [
      'an empty model follows the middle of new bounds',
      undefined,
      [
        { bounds: { min: 0, max: 10 }, shows: '5' },
        { bounds: { min: 0, max: 20 }, shows: '10' },
      ],
    ],
  ]
  describe.each([
    ['in a field, with no fall-through attribute', true],
    ['with an aria-label', false],
  ])('%s', (_name, inField) => {
    test.each(boundCases)('%s, and the model is never rewritten', async (_case, initial, steps) => {
      const [first, ...rest] = steps
      if (!first) throw new Error('A case needs a first step')
      const bounds = shallowRef<Bounds>(first.bounds)
      const model = shallowRef<number | undefined>(initial)
      const updates: unknown[] = []
      const control = () =>
        h(TRange, {
          modelValue: model.value,
          'onUpdate:modelValue': (value: number | undefined) => {
            updates.push(value)
            model.value = value
          },
          ...bounds.value,
          ...(inField ? {} : { 'aria-label': 'Volume' }),
        })
      const screen = await render({
        render: () => (inField ? h(TFormField, { label: 'Volume' }, { default: control }) : control()),
      })
      expect(range(screen.container).hasAttribute('aria-label')).toBe(!inField)
      expect(range(screen.container).value).toBe(first.shows)
      for (const step of rest) {
        bounds.value = step.bounds
        if ('model' in step) model.value = step.model
        await nextTick()
        expect(range(screen.container).value).toBe(step.shows)
      }
      expect(updates).toEqual([])
    })
  })

  test('a model between steps shows at the nearest step and is not rewritten', async () => {
    const { root, model, updates } = await renderBound({ min: 0, max: 20, step: 5 }, 7)
    expect(range(root).value).toBe('5')
    await nextTick()
    expect(updates).toEqual([])
    expect(model.value).toBe(7)
  })

  test('without v-model it keeps its own value', async () => {
    const screen = await render({
      render: () => h(TRange, { min: 0, max: 10, 'aria-label': 'Volume' }),
    })
    const control = range(screen.container)
    expect(control.value).toBe('5')
    slide(control, '8')
    await nextTick()
    expect(control.value).toBe('8')
  })

  test('disabled disables it', async () => {
    const { root } = await renderBound({ disabled: true }, 3)
    expect(range(root).disabled).toBe(true)
    await expectNoAxeViolations(root)
  })

  test.each([
    [{ invalid: true }, 'true'],
    [{ valid: true }, null],
    [{ invalid: true, valid: true }, 'true'],
  ])('its own state %o sets aria-invalid and draws no state class', async (props, ariaInvalid) => {
    const { root } = await renderBound(props, 3)
    // Tabler and Bootstrap draw no invalid or valid state on a range, so none is set.
    expect(range(root).className).toBe('form-range')
    expect(range(root).getAttribute('aria-invalid')).toBe(ariaInvalid)
    expectClassContract(root)
  })

  test('inside a field it takes the field id, label, description and state, and never required', async () => {
    const { root } = await renderBound({ min: 0, max: 10 }, 3, {
      label: 'Volume',
      hint: 'Loud is ten.',
      feedback: 'Too loud.',
      invalid: true,
      required: true,
    })
    const control = range(root)
    expect(control.id).not.toBe('')
    expect(element(root, 'label.form-label').getAttribute('for')).toBe(control.id)
    expect(element(root, 'label.form-label').classList.contains('required')).toBe(true)
    // `required` does not apply to a range: the browser ignores it, and a range always has a value.
    expect(control.hasAttribute('required')).toBe(false)
    expect(control.getAttribute('aria-invalid')).toBe('true')
    expect(control.getAttribute('aria-describedby')).toBe(
      `${element(root, '.invalid-feedback').id} ${element(root, '.form-text').id}`,
    )
    expectClassContract(root)
    await expectNoAxeViolations(root, theme === 'light' ? lightContrastOff : {})
  })

  test('other attributes go on the input', async () => {
    const { root } = await renderBound({ class: 'mb-2', name: 'volume', 'aria-valuetext': 'three' }, 3)
    expect(range(root).className).toBe('form-range mb-2')
    expect(range(root).name).toBe('volume')
    expect(range(root).getAttribute('aria-valuetext')).toBe('three')
  })
})
