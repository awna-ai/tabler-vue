import { userEvent } from 'vitest/browser'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { cleanup, render } from 'vitest-browser-vue'
import { h, nextTick, ref } from 'vue'
import { TConfigProvider, TSegmentedControl, type TSegmentedOption } from '../src/index'
import { expectNoAxeViolations } from './support/axe'
import { expectClassContract } from './support/class-contract'

const options: TSegmentedOption[] = [
  { value: 'daily', label: 'Daily' },
  { value: 'weekly', label: 'Weekly' },
  { value: 'monthly', label: 'Monthly' },
]

function element(root: ParentNode, selector: string): HTMLElement {
  const found = root.querySelector<HTMLElement>(selector)
  if (!found) throw new Error(`Missing ${selector}`)
  return found
}
function at<T>(list: readonly T[], index: number): T {
  const found = list[index]
  if (found === undefined) throw new Error(`Missing item ${String(index)}`)
  return found
}
const radios = (root: ParentNode) => [...root.querySelectorAll<HTMLButtonElement>('[role="radio"]')]
const radio = (root: ParentNode, index: number) => at(radios(root), index)
// The unchecked segment's text falls just under AA in the light theme (see the markup test).
const lightContrastOff = { rules: { 'color-contrast': { enabled: false } } }
const checked = (root: ParentNode) => radios(root).findIndex((r) => r.getAttribute('aria-checked') === 'true')

// A parent that applies each update, as `v-model` does.
async function renderModel(
  initial: string | undefined,
  extra: { disabled?: boolean } = {},
  list: readonly TSegmentedOption[] = options,
) {
  const updates: (string | undefined)[] = []
  const model = ref(initial)
  const screen = await render({
    render: () =>
      h(TSegmentedControl, {
        options: list,
        label: 'Period',
        modelValue: model.value,
        'onUpdate:modelValue': (value: string | undefined) => {
          updates.push(value)
          model.value = value
        },
        ...extra,
      }),
  })
  return { screen, model, updates, root: screen.container }
}

describe.each(['light', 'dark'])('%s segmented control', (theme) => {
  beforeEach(() => {
    document.documentElement.setAttribute('data-bs-theme', theme)
  })
  afterEach(() => {
    cleanup()
    document.documentElement.removeAttribute('data-bs-theme')
  })

  test('renders Tabler segmented markup as a named radio group', async () => {
    const screen = await render(TSegmentedControl, {
      props: { options, label: 'Period', modelValue: 'weekly' },
      attrs: { id: 'period' },
    })
    const root = screen.container
    const group = element(root, '.nav-segmented')
    expect(group.parentElement).toBe(root)
    // One root element, so attributes fall through to the group.
    expect(group.id).toBe('period')
    expect(group.tagName).toBe('DIV')
    expect(group.className).toBe('nav nav-segmented')
    expect(group.getAttribute('role')).toBe('radiogroup')
    expect(group.getAttribute('aria-label')).toBe('Period')
    expect(
      radios(root).map((r) => [
        r.tagName,
        r.type,
        r.className,
        r.getAttribute('aria-checked'),
        r.textContent.trim(),
      ]),
    ).toEqual([
      ['BUTTON', 'button', 'nav-link', 'false', 'Daily'],
      ['BUTTON', 'button', 'nav-link active', 'true', 'Weekly'],
      ['BUTTON', 'button', 'nav-link', 'false', 'Monthly'],
    ])
    expect([...group.children]).toEqual(radios(root))
    // Tab enters on the checked option.
    const before = document.createElement('button')
    before.textContent = 'before'
    root.prepend(before)
    before.focus()
    await userEvent.tab()
    expect(document.activeElement).toBe(radio(root, 1))
    expectClassContract(root)
    // Tabler's unchecked segment text is #737373 on #f5f5f5 in the light theme, 4.34:1, just under AA (the docs
    // name it); the dark theme keeps every rule on.
    await expectNoAxeViolations(root, theme === 'light' ? lightContrastOff : {})
  })

  test.each<[{ size?: 'sm' | 'md' | 'lg'; vertical?: boolean; fill?: boolean }, string]>([
    [{ size: 'sm' }, 'nav nav-segmented nav-sm'],
    [{ size: 'lg' }, 'nav nav-segmented nav-lg'],
    [{ size: 'md' }, 'nav nav-segmented'],
    // A size outside the map, a prototype key included, adds no class.
    [{ size: 'constructor' as 'md' }, 'nav nav-segmented'],
    [{ vertical: true }, 'nav nav-segmented nav-segmented-vertical'],
    [{ fill: true }, 'nav nav-segmented w-100'],
    [{ size: 'lg', vertical: true, fill: true }, 'nav nav-segmented nav-lg nav-segmented-vertical w-100'],
  ])('%o sets the classes %s', async (props, classes) => {
    const screen = await render(TSegmentedControl, { props: { options, label: 'Period', ...props } })
    expect(element(screen.container, '[role="radiogroup"]').className).toBe(classes)
    expectClassContract(screen.container)
  })

  test('a press checks an option and writes v-model; the parent changes it back', async () => {
    const { root, model, updates } = await renderModel('daily')
    await userEvent.click(radio(root, 2))
    await expect.poll(() => checked(root)).toBe(2)
    expect(updates).toEqual(['monthly'])
    expect(radio(root, 2).className).toBe('nav-link active')
    expect(radio(root, 0).className).toBe('nav-link')
    model.value = 'weekly'
    await nextTick()
    expect(checked(root)).toBe(1)
    expect(updates).toEqual(['monthly'])
    // Pressing the checked option again writes nothing.
    await userEvent.click(radio(root, 1))
    expect(updates).toEqual(['monthly'])
  })

  test.each([
    ['no value', undefined],
    ['an unknown value', 'yearly'],
  ])('with %s nothing is checked, Tab enters on the first option and Space checks it', async (_, initial) => {
    const { root, updates } = await renderModel(initial)
    expect(checked(root)).toBe(-1)
    expect(root.querySelector('.active')).toBeNull()
    const before = document.createElement('button')
    before.textContent = 'before'
    root.prepend(before)
    before.focus()
    await userEvent.tab()
    expect(document.activeElement).toBe(radio(root, 0))
    expect(updates).toEqual([])
    await userEvent.keyboard(' ')
    await expect.poll(() => checked(root)).toBe(0)
    expect(updates).toEqual(['daily'])
    await expectNoAxeViolations(root, theme === 'light' ? lightContrastOff : {})
  })

  test('arrow keys in both axes move, check, skip disabled options and wrap', async () => {
    const list: TSegmentedOption[] = [
      { value: 'daily', label: 'Daily' },
      { value: 'weekly', label: 'Weekly', disabled: true },
      { value: 'monthly', label: 'Monthly' },
      { value: 'yearly', label: 'Yearly' },
    ]
    const { root, updates } = await renderModel('daily', {}, list)
    radio(root, 0).focus()
    await userEvent.keyboard('{ArrowRight}')
    await expect.poll(() => checked(root)).toBe(2)
    expect(document.activeElement).toBe(radio(root, 2))
    await userEvent.keyboard('{ArrowDown}')
    await expect.poll(() => checked(root)).toBe(3)
    await userEvent.keyboard('{ArrowRight}')
    await expect.poll(() => checked(root)).toBe(0)
    await userEvent.keyboard('{ArrowUp}')
    await expect.poll(() => checked(root)).toBe(3)
    await userEvent.keyboard('{ArrowLeft}')
    await expect.poll(() => checked(root)).toBe(2)
    expect(updates).toEqual(['monthly', 'yearly', 'daily', 'yearly', 'monthly'])
    // An arrow held while focus leaves the group, and released outside it, checks nothing on a later focus.
    const outside = document.createElement('button')
    outside.textContent = 'outside'
    root.append(outside)
    await userEvent.keyboard('{ArrowRight>}')
    await expect.poll(() => checked(root)).toBe(3)
    outside.focus()
    await userEvent.keyboard('{/ArrowRight}')
    radio(root, 0).focus()
    await nextTick()
    expect(checked(root)).toBe(3)
    expect(updates).toEqual(['monthly', 'yearly', 'daily', 'yearly', 'monthly', 'yearly'])
    // Once the arrow is up, focus from elsewhere checks nothing.
    radio(root, 2).focus()
    await nextTick()
    expect(document.activeElement).toBe(radio(root, 2))
    expect(updates).toEqual(['monthly', 'yearly', 'daily', 'yearly', 'monthly', 'yearly'])
  })

  test('arrow keys follow a right-to-left layout', async () => {
    const updates: (string | undefined)[] = []
    const screen = await render({
      render: () =>
        h(TConfigProvider, { dir: 'rtl' }, () =>
          h(TSegmentedControl, {
            options,
            label: 'Period',
            modelValue: 'daily',
            'onUpdate:modelValue': (value: string | undefined) => {
              updates.push(value)
            },
          }),
        ),
    })
    radio(screen.container, 0).focus()
    await userEvent.keyboard('{ArrowLeft}')
    await expect.poll(() => updates).toEqual(['weekly'])
  })

  test('a disabled option, or a disabled group, cannot be checked', async () => {
    const list: TSegmentedOption[] = [
      { value: 'daily', label: 'Daily' },
      { value: 'weekly', label: 'Weekly', disabled: true },
    ]
    const { root, updates } = await renderModel('daily', {}, list)
    expect(radios(root).map((r) => r.disabled)).toEqual([false, true])
    await userEvent.click(radio(root, 1), { force: true })
    await nextTick()
    expect(updates).toEqual([])
    expectClassContract(root)
    await expectNoAxeViolations(root, theme === 'light' ? lightContrastOff : {})
    cleanup()
    const off = await renderModel('daily', { disabled: true })
    expect(radios(off.root).map((r) => r.disabled)).toEqual([true, true, true])
    await userEvent.click(radio(off.root, 1), { force: true })
    await nextTick()
    expect(off.updates).toEqual([])
    // With every option disabled, Tab passes the control by.
    const before = document.createElement('button')
    const after = document.createElement('button')
    before.textContent = 'before'
    after.textContent = 'after'
    off.root.prepend(before)
    off.root.append(after)
    before.focus()
    await userEvent.tab()
    expect(document.activeElement).toBe(after)
    // Disabled controls are exempt from the contrast rule, so every rule stays on.
    await expectNoAxeViolations(off.root)
  })

  test('the option slot replaces the button content with the option and its state', async () => {
    const screen = await render(TSegmentedControl, {
      props: { options, label: 'Period', modelValue: 'monthly' },
      slots: {
        option: ({ option, checked: on }: { option: TSegmentedOption; checked: boolean }) =>
          h('span', `${option.label}${on ? '*' : ''}`),
      },
    })
    expect(radios(screen.container).map((r) => r.innerHTML)).toEqual([
      '<span>Daily</span>',
      '<span>Weekly</span>',
      '<span>Monthly*</span>',
    ])
  })

  test('renders with no Vue warnings, and with no options', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    try {
      const screen = await render(TSegmentedControl, { props: { options: [], label: 'Empty' } })
      expect(element(screen.container, '[role="radiogroup"]').children).toHaveLength(0)
      await renderModel('daily')
      expect(warn).not.toHaveBeenCalled()
    } finally {
      warn.mockRestore()
    }
  })
})
