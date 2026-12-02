import { userEvent } from 'vitest/browser'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { cleanup, render } from 'vitest-browser-vue'
import { defineComponent, h, nextTick, shallowRef } from 'vue'
import { TFormField, TPasswordStrength, provideTablerVue } from '../src/index'
import { loadStrength } from '../src/widgets/strength'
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
const field = (root: ParentNode) => inputIn(root, 'input')
const meter = (root: ParentNode) => part(root, '.strength')
const text = (root: ParentNode) => part(root, '.strength-text')
const filled = (root: ParentNode) => root.querySelectorAll('.strength-segment.active').length

async function loaded(root: ParentNode) {
  const Strength = await loadStrength()
  await expect.poll(() => Strength.getInstance(meter(root))).not.toBeNull()
  return Strength
}

async function renderStrength(props: Record<string, unknown> = {}, inField = true) {
  const model = shallowRef<string | undefined>(
    'modelValue' in props ? (props.modelValue as string | undefined) : '',
  )
  const levels: unknown[] = []
  const control = () =>
    h(TPasswordStrength, {
      ...props,
      modelValue: model.value,
      'onUpdate:modelValue': (value: string | undefined) => (model.value = value),
      onStrength: (level: unknown) => levels.push(level),
    })
  const screen = await render({
    render: () => (inField ? h(TFormField, { label: 'Password' }, control) : control()),
  })
  return { screen, model, levels, root: screen.container }
}

// Tabler colours the level word with its status colours, which fall short of 4.5:1 (measured by axe, the same on 1.6.0
// and 1.7.5): in light, weak 4.46, fair 2.04, good 2.92 and strong 2.62 on #fafafa; in dark, weak 3.84 on #171717.
// Kept, by the library's contrast rule (Tabler's own colours, documented), so contrast is off only for those cases.
function levelContrast(level: string) {
  const light = document.documentElement.getAttribute('data-bs-theme') === 'light'
  return light || level === 'weak' ? contrastOff : {}
}
// A field's feedback in the light theme: Tabler's status colours again, as in the other form specs.
function lightContrast() {
  return document.documentElement.getAttribute('data-bs-theme') === 'light' ? contrastOff : {}
}
const contrastOff = { rules: { 'color-contrast': { enabled: false } } }

async function typeInto(root: ParentNode, value: string): Promise<void> {
  await userEvent.click(field(root))
  await userEvent.keyboard(value)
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

themed('password strength', () => {
  test('renders a labelled password field, an empty four-segment meter and its text', async () => {
    const { root } = await renderStrength()
    await loaded(root)
    const input = field(root)
    expect(input.type).toBe('password')
    expect(input.className).toBe('form-control')
    expect(input.getAttribute('autocomplete')).toBe('new-password')
    expect(root.querySelector('label')?.htmlFor).toBe(input.id)
    const bar = meter(root)
    expect(bar.getAttribute('role')).toBe('progressbar')
    expect(bar.getAttribute('aria-label')).toBe('Password strength')
    expect(bar.getAttribute('aria-valuenow')).toBe('0')
    expect(bar.getAttribute('aria-valuemax')).toBe('4')
    expect(bar.hasAttribute('aria-valuetext')).toBe(false)
    const segments = [...bar.querySelectorAll('.strength-segment')]
    expect(segments).toHaveLength(4)
    expect(segments.every((segment) => segment.getAttribute('aria-hidden') === 'true')).toBe(true)
    expect(filled(root)).toBe(0)
    expect(text(root).textContent).toBe('')
    expect(text(root).getAttribute('aria-live')).toBe('polite')
    expectClassContract(root)
    await expectNoAxeViolations(root)
  })

  test.each([
    ['abc', 'weak', 'Weak', 1],
    ['Abcdefg1', 'fair', 'Fair', 2],
    ['Abcdefg1!', 'good', 'Good', 3],
    ['Abcdefghijk1!?', 'strong', 'Strong', 4],
  ])('typing %s shows %s', async (password, level, word, segments) => {
    const { root, model, levels } = await renderStrength()
    await loaded(root)
    await typeInto(root, password)
    expect(model.value).toBe(password)
    const bar = meter(root)
    expect(bar.dataset.bsStrength).toBe(level)
    expect(bar.getAttribute('aria-valuenow')).toBe(String(segments))
    expect(bar.getAttribute('aria-valuetext')).toBe(word)
    expect(filled(root)).toBe(segments)
    expect(text(root).textContent).toBe(word)
    expect(levels.at(-1)).toBe(level)
    expectClassContract(root)
    await expectNoAxeViolations(root, levelContrast(level))
  })

  test('clearing the field empties the meter and emits null', async () => {
    const { root, levels } = await renderStrength()
    await loaded(root)
    await typeInto(root, 'abc')
    await userEvent.keyboard('{Backspace}{Backspace}{Backspace}')
    expect(filled(root)).toBe(0)
    expect(text(root).textContent).toBe('')
    expect(meter(root).hasAttribute('aria-valuetext')).toBe(false)
    expect(levels).toEqual(['weak', null])
  })

  test('a password set by the parent is rated', async () => {
    const { root, model, levels } = await renderStrength()
    await loaded(root)
    model.value = 'Abcdefg1!'
    await expect.poll(() => text(root).textContent).toBe('Good')
    expect(field(root).value).toBe('Abcdefg1!')
    expect(levels).toEqual(['good'])
    model.value = ''
    await expect.poll(() => filled(root)).toBe(0)
    expect(levels).toEqual(['good', null])
  })

  test('a password given before the widget starts is rated once it starts', async () => {
    const { root, levels } = await renderStrength({ modelValue: 'abc' })
    await loaded(root)
    await expect.poll(() => text(root).textContent).toBe('Weak')
    expect(levels).toEqual(['weak'])
  })

  test('minLength sets the length a password needs to score for length', async () => {
    const { root } = await renderStrength({ minLength: 4 })
    await loaded(root)
    await typeInto(root, 'abcd')
    expect(text(root).textContent).toBe('Weak')
    expect(meter(root).getAttribute('aria-valuenow')).toBe('1')
    await typeInto(root, 'A1')
    // 6 characters: the minimum, lowercase, uppercase and a digit score 4.
    expect(text(root).textContent).toBe('Fair')
  })

  test('new options restart the meter from empty, so an emptied field shows no stale word', async () => {
    const minLength = shallowRef(8)
    const model = shallowRef<string | undefined>('abc')
    const screen = await render({
      render: () =>
        h(TFormField, { label: 'Password' }, () =>
          h(TPasswordStrength, {
            minLength: minLength.value,
            modelValue: model.value,
            'onUpdate:modelValue': (value: string | undefined) => (model.value = value),
          }),
        ),
    })
    const root = screen.container
    const Strength = await loaded(root)
    await expect.poll(() => text(root).textContent).toBe('Weak')
    const first = Strength.getInstance(meter(root))
    minLength.value = 2
    await expect.poll(() => Strength.getInstance(meter(root))).not.toBe(first)
    expect(text(root).textContent).toBe('Weak')
    model.value = ''
    await expect.poll(() => filled(root)).toBe(0)
    expect(text(root).textContent).toBe('')
  })

  test('the meter label and level words come from the locale', async () => {
    const Provider = defineComponent({
      setup() {
        provideTablerVue({
          locale: {
            passwordStrength: 'Force du mot de passe',
            strengthWeak: 'Faible',
            strengthFair: 'Moyen',
            strengthGood: 'Bon',
            strengthStrong: 'Fort',
          },
        })
        return () =>
          h(TFormField, { label: 'Mot de passe' }, () => h(TPasswordStrength, { modelValue: 'Abcdefg1' }))
      },
    })
    const screen = await render(Provider)
    const root = screen.container
    await loaded(root)
    expect(meter(root).getAttribute('aria-label')).toBe('Force du mot de passe')
    await expect.poll(() => text(root).textContent).toBe('Moyen')
    expect(meter(root).getAttribute('aria-valuetext')).toBe('Moyen')
  })

  test('the password is never logged, stored, sent, emitted or written into the page', async () => {
    const secret = 'Zq9!wexample-secret'
    const spies = [
      vi.spyOn(console, 'log'),
      vi.spyOn(console, 'info'),
      vi.spyOn(console, 'warn'),
      vi.spyOn(console, 'error'),
      vi.spyOn(console, 'debug'),
      vi.spyOn(Storage.prototype, 'setItem'),
      vi.spyOn(window, 'fetch'),
      vi.spyOn(navigator, 'sendBeacon'),
      vi.spyOn(XMLHttpRequest.prototype, 'send'),
    ]
    const cookie = document.cookie
    const { root, levels } = await renderStrength()
    await loaded(root)
    await typeInto(root, secret)
    expect(text(root).textContent).toBe('Strong')
    for (const spy of spies) expect(spy).not.toHaveBeenCalled()
    expect(document.cookie).toBe(cookie)
    expect(JSON.stringify(levels)).not.toContain(secret)
    expect(document.documentElement.outerHTML).not.toContain(secret)
  })

  test('invalid and valid mark the field, and a field passes its state, id, description and required', async () => {
    const { root } = await renderStrength({ invalid: true })
    await loaded(root)
    expect(field(root).className).toBe('form-control is-invalid')
    expect(field(root).getAttribute('aria-invalid')).toBe('true')
    cleanup()
    const screen = await render({
      render: () =>
        h(
          TFormField,
          { label: 'Password', valid: true, required: true, feedback: 'Looks good', hint: '8 or more' },
          () => h(TPasswordStrength),
        ),
    })
    const root2 = screen.container
    await loaded(root2)
    const input = field(root2)
    expect(input.className).toBe('form-control is-valid')
    expect(input.required).toBe(true)
    const described = input.getAttribute('aria-describedby')?.split(' ') ?? []
    expect(described.map((id) => document.getElementById(id)?.textContent)).toEqual([
      'Looks good',
      '8 or more',
    ])
    expectClassContract(root2)
    await expectNoAxeViolations(root2, lightContrast())
  })

  test('size uses the form-control classes, and an unknown size adds none', async () => {
    const { root } = await renderStrength({ size: 'sm' })
    expect(field(root).className).toBe('form-control form-control-sm')
    expectClassContract(root)
    cleanup()
    const unknown = await renderStrength({ size: 'toString' })
    expect(field(unknown.root).className).toBe('form-control')
  })

  test('disabled and readonly reach the input', async () => {
    const { root } = await renderStrength({ disabled: true })
    await loaded(root)
    expect(field(root).disabled).toBe(true)
    await expectNoAxeViolations(root)
    cleanup()
    const readonly = await renderStrength({ readonly: true })
    expect(field(readonly.root).readOnly).toBe(true)
  })

  test('class and style go on the wrapper, other attributes on the input, which stays a password field', async () => {
    const { root } = await renderStrength(
      {
        class: 'mb-4',
        style: 'max-width: 20rem',
        'aria-label': 'New password',
        name: 'password',
        type: 'text',
        autocomplete: 'off',
      },
      false,
    )
    await loaded(root)
    const wrapper = root.firstElementChild as HTMLElement
    expect(wrapper.classList.contains('mb-4')).toBe(true)
    expect(wrapper.style.maxWidth).toBe('20rem')
    expect(field(root).getAttribute('aria-label')).toBe('New password')
    expect(field(root).name).toBe('password')
    expect(field(root).type).toBe('password')
    expect(field(root).getAttribute('autocomplete')).toBe('off')
    await expectNoAxeViolations(root)
  })

  test('unmounting releases the widget and leaves nothing behind', async () => {
    const before = bodyChildren()
    const { screen, root } = await renderStrength({ modelValue: 'abc' })
    const Strength = await loaded(root)
    const element = meter(root)
    await screen.unmount()
    expectWidgetReleased(Strength, element, before, root)
  })

  test('a widget that fails to start emits load-error', async () => {
    const Strength = await loadStrength()
    const reason = new Error('create failed')
    vi.spyOn(Strength, 'getOrCreateInstance').mockImplementationOnce(() => {
      throw reason
    })
    const errors: unknown[] = []
    await renderStrength({ 'onLoad-error': (error: unknown) => errors.push(error) })
    await expect.poll(() => errors).toEqual([reason])
  })

  test('typing after a re-render still rates the field', async () => {
    const invalid = shallowRef(false)
    const screen = await render({
      render: () =>
        h(TFormField, { label: 'Password' }, () => h(TPasswordStrength, { invalid: invalid.value })),
    })
    const root = screen.container
    await loaded(root)
    invalid.value = true
    await nextTick()
    await typeInto(root, 'abc')
    expect(text(root).textContent).toBe('Weak')
    // A drawn level survives a later re-render.
    invalid.value = false
    await nextTick()
    expect(text(root).textContent).toBe('Weak')
    expect(filled(root)).toBe(1)
    expect(meter(root).getAttribute('aria-valuenow')).toBe('1')
  })

  test('new options emit no level when the level stays the same', async () => {
    const minLength = shallowRef(8)
    const levels: unknown[] = []
    const screen = await render({
      render: () =>
        h(TFormField, { label: 'Password' }, () =>
          h(TPasswordStrength, {
            minLength: minLength.value,
            modelValue: 'abc',
            onStrength: (level: unknown) => levels.push(level),
          }),
        ),
    })
    const root = screen.container
    const Strength = await loaded(root)
    await expect.poll(() => levels).toEqual(['weak'])
    const first = Strength.getInstance(meter(root))
    minLength.value = 9
    await expect.poll(() => Strength.getInstance(meter(root))).not.toBe(first)
    await nextTick()
    expect(levels).toEqual(['weak'])
  })

  test('a minLength given as a string from a template still rates, and an unusable one falls back to 8', async () => {
    // `abcd1` scores 3 (fair) with a minimum of 4, and 2 (weak) with the fallback of 8.
    const { root, levels } = await renderStrength({ minLength: '4', modelValue: 'abcd1' })
    await loaded(root)
    await expect.poll(() => levels).toEqual(['fair'])
    cleanup()
    // `abcdefgh1` scores 3 (fair) with the fallback of 8, and 2 (weak) with a minimum of 0 or none.
    for (const odd of ['many', '', ' ']) {
      const errors: unknown[] = []
      const other = await renderStrength({
        minLength: odd,
        modelValue: 'abcdefgh1',
        'onLoad-error': (e: unknown) => errors.push(e),
      })
      await loaded(other.root)
      await expect.poll(() => other.levels).toEqual(['fair'])
      expect(errors, odd).toEqual([])
      cleanup()
    }
  })

  test('the meter keeps its own rules whatever Tabler attributes end up on it', async () => {
    const minLength = shallowRef(8)
    const screen = await render({
      render: () =>
        h(TFormField, { label: 'Password' }, () =>
          h(TPasswordStrength, { minLength: minLength.value, modelValue: 'abc' }),
        ),
    })
    const root = screen.container
    const Strength = await loaded(root)
    meter(root).setAttribute('data-bs-thresholds', '[0,0,0]')
    meter(root).setAttribute('data-bs-weights', '{"lowercase":9}')
    const first = Strength.getInstance(meter(root))
    minLength.value = 9
    await expect.poll(() => Strength.getInstance(meter(root))).not.toBe(first)
    expect(text(root).textContent).toBe('Weak')
  })

  test('Tabler data attributes passed through are dropped from the password field', async () => {
    const { screen, root } = await renderStrength(
      // Vue's `^` prefix forces an attribute (a `.attr` binding).
      { 'data-bs-strength': '', 'data-tblr-strength': '', '^data-bs-thresholds': '[0,0,0]' },
      false,
    )
    const Strength = await loaded(root)
    const input = field(root)
    expect(input.hasAttribute('data-bs-strength')).toBe(false)
    expect(input.hasAttribute('data-tblr-strength')).toBe(false)
    expect(input.hasAttribute('data-bs-thresholds')).toBe(false)
    expect(Strength.getInstance(input)).toBeNull()
    await screen.unmount()
  })

  test('a composition writes the model only when it ends', async () => {
    const { root, model } = await renderStrength()
    await loaded(root)
    const input = field(root)
    input.focus()
    input.dispatchEvent(new CompositionEvent('compositionstart', { bubbles: true }))
    input.value = 'ab'
    input.dispatchEvent(new InputEvent('input', { bubbles: true, isComposing: true }))
    await nextTick()
    expect(model.value).toBe('')
    input.dispatchEvent(new CompositionEvent('compositionend', { bubbles: true, data: 'ab' }))
    await nextTick()
    expect(model.value).toBe('ab')
  })
})
