import { userEvent } from 'vitest/browser'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { cleanup, render } from 'vitest-browser-vue'
import { h, nextTick, ref } from 'vue'
import { TConfigProvider, TTabs, type TabsVariant, type TTabsItem } from '../src/index'
import { expectNoAxeViolations } from './support/axe'
import { expectClassContract } from './support/class-contract'

const items: TTabsItem[] = [
  { value: 'home', label: 'Home' },
  { value: 'profile', label: 'Profile' },
  { value: 'settings', label: 'Settings' },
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
const tabs = (root: ParentNode) => [...root.querySelectorAll<HTMLButtonElement>('[role="tab"]')]
const tab = (root: ParentNode, index: number) => at(tabs(root), index)
const panes = (root: ParentNode) => [...root.querySelectorAll<HTMLElement>('.tab-pane')]
const pane = (root: ParentNode, index: number) => at(panes(root), index)
const selected = (root: ParentNode) => tabs(root).findIndex((t) => t.getAttribute('aria-selected') === 'true')
// The panel slot prints each panel's own text, so the visible text names the shown panel.
const panelText = (root: ParentNode) =>
  panes(root)
    .filter((p) => getComputedStyle(p).display !== 'none')
    .map((p) => p.textContent.trim())

// Tabler's active pill in the dark theme is #066fd1 on #15222d, 3.23:1, under AA (the docs name it); tabs keep every
// rule on in both themes on Tabler 1.7.5.
const contrastOff = { rules: { 'color-contrast': { enabled: false } } }
declare const __TABLER_VUE_CORE__: string

const panel = ({ item, active }: { item: TTabsItem; active: boolean }) =>
  h('p', `${item.label} panel${active ? ' (active)' : ''}`)

// A parent that applies each update, as `v-model` does.
async function renderModel(initial: string | undefined, list: readonly TTabsItem[] = items) {
  const updates: (string | undefined)[] = []
  const model = ref(initial)
  const screen = await render({
    render: () =>
      h(
        TTabs,
        {
          items: list,
          modelValue: model.value,
          'onUpdate:modelValue': (value: string | undefined) => {
            updates.push(value)
            model.value = value
          },
        },
        { panel },
      ),
  })
  return { screen, model, updates, root: screen.container }
}

describe.each(['light', 'dark'])('%s tabs', (theme) => {
  // Tabler 1.6.0 colors an inactive tab #737373 in the dark theme, 3.78:1 on the page and 3.19:1 on a card, under AA;
  // 1.7.5 passes (the docs name it).
  const tabContrast = __TABLER_VUE_CORE__ === 'min' && theme === 'dark' ? contrastOff : {}
  beforeEach(() => {
    document.documentElement.setAttribute('data-bs-theme', theme)
  })
  afterEach(() => {
    cleanup()
    document.documentElement.removeAttribute('data-bs-theme')
  })

  test('renders Tabler tab markup with linked tab and panel semantics', async () => {
    const screen = await render(TTabs, {
      props: { items, modelValue: 'home' },
      slots: { panel },
      attrs: { id: 'account' },
    })
    const root = screen.container
    // One root element, so attributes fall through to it.
    expect(element(root, ':scope > div').id).toBe('account')
    const list = element(root, 'ul')
    expect(list.className).toBe('nav nav-tabs')
    expect(list.getAttribute('role')).toBe('tablist')
    expect(list.getAttribute('aria-label')).toBeNull()
    const lis = [...list.children]
    expect(lis.map((li) => [li.tagName, li.className, li.getAttribute('role')])).toEqual([
      ['LI', 'nav-item', 'presentation'],
      ['LI', 'nav-item', 'presentation'],
      ['LI', 'nav-item', 'presentation'],
    ])
    expect(
      tabs(root).map((t) => [
        t.tagName,
        t.type,
        t.className,
        t.getAttribute('aria-selected'),
        t.textContent.trim(),
      ]),
    ).toEqual([
      ['BUTTON', 'button', 'nav-link active', 'true', 'Home'],
      ['BUTTON', 'button', 'nav-link', 'false', 'Profile'],
      ['BUTTON', 'button', 'nav-link', 'false', 'Settings'],
    ])
    expect(element(root, '.tab-content').parentElement?.tagName).toBe('DIV')
    expect(panes(root).map((p) => [p.className, p.getAttribute('role')])).toEqual([
      ['tab-pane active show', 'tabpanel'],
      ['tab-pane', 'tabpanel'],
      ['tab-pane', 'tabpanel'],
    ])
    // Each tab names its panel and each panel its tab, by id.
    for (const [index, t] of tabs(root).entries()) {
      const controlled = document.getElementById(t.getAttribute('aria-controls') ?? '')
      expect(controlled).toBe(pane(root, index))
      expect(pane(root, index).getAttribute('aria-labelledby')).toBe(t.id)
    }
    // Only the shown panel is rendered and visible.
    expect(panelText(root)).toEqual(['Home panel (active)'])
    expect(pane(root, 1).textContent).toBe('')
    expectClassContract(root)
    await expectNoAxeViolations(root, tabContrast)
  })

  test('styles: pills, fill and a label for the tab list', async () => {
    const screen = await render(TTabs, {
      props: { items, variant: 'pills', fill: true, label: 'Account sections' },
      slots: { panel },
    })
    const list = element(screen.container, 'ul')
    expect(list.className).toBe('nav nav-pills nav-fill')
    expect(list.getAttribute('aria-label')).toBe('Account sections')
    expectClassContract(screen.container)
    await expectNoAxeViolations(screen.container, theme === 'dark' ? contrastOff : {})
  })

  test.each(['constructor', 'unknown'])(
    'a variant outside the map, %s, falls back to tabs',
    async (variant) => {
      const screen = await render(TTabs, { props: { items, variant: variant as TabsVariant, card: true } })
      expect(element(screen.container, 'ul').className).toBe('nav nav-tabs card-header-tabs')
    },
  )

  test.each([
    ['tabs', 'nav nav-tabs card-header-tabs'],
    ['pills', 'nav nav-pills card-header-pills'],
  ] as const)(
    'card puts the %s in the card header and the panels in the card body',
    async (variant, classes) => {
      const screen = await render(TTabs, { props: { items, card: true, variant }, slots: { panel } })
      const root = screen.container
      const card = element(root, '.card')
      expect(card.parentElement).toBe(root)
      expect([...card.children].map((child) => child.className)).toEqual(['card-header', 'card-body'])
      const list = element(card, ':scope > .card-header > ul')
      expect(list.className).toBe(classes)
      expect(element(card, ':scope > .card-body > .tab-content').children).toHaveLength(3)
      expect(panelText(root)).toEqual(['Home panel (active)'])
      expectClassContract(root)
      await expectNoAxeViolations(root, variant === 'pills' && theme === 'dark' ? contrastOff : tabContrast)
    },
  )

  test('a press selects a tab and writes v-model; the parent switches it back', async () => {
    const { root, model, updates } = await renderModel('home')
    await userEvent.click(tab(root, 1))
    await expect.poll(() => selected(root)).toBe(1)
    expect(updates).toEqual(['profile'])
    expect(panelText(root)).toEqual(['Profile panel (active)'])
    expect(tab(root, 1).className).toBe('nav-link active')
    expect(pane(root, 1).className).toBe('tab-pane active show')
    expect(pane(root, 0).className).toBe('tab-pane')
    model.value = 'settings'
    await nextTick()
    expect(selected(root)).toBe(2)
    // Reka shows the panel once its presence updates, a tick later.
    await expect.poll(() => panelText(root)).toEqual(['Settings panel (active)'])
    expect(updates).toEqual(['profile'])
    // Pressing the selected tab again writes nothing.
    await userEvent.click(tab(root, 2))
    expect(updates).toEqual(['profile'])
  })

  test.each([
    ['no value', undefined],
    ['an unknown value', 'missing'],
  ])('with %s, the first enabled tab shows and nothing is written back', async (_, initial) => {
    const list: TTabsItem[] = [{ value: 'first', label: 'First', disabled: true }, ...items]
    const { root, updates } = await renderModel(initial, list)
    expect(selected(root)).toBe(1)
    expect(panelText(root)).toEqual(['Home panel (active)'])
    await nextTick()
    expect(updates).toEqual([])
  })

  test('arrow keys, Home and End move between tabs, select them, skip disabled ones and wrap', async () => {
    const list: TTabsItem[] = [
      { value: 'home', label: 'Home' },
      { value: 'off', label: 'Off', disabled: true },
      { value: 'profile', label: 'Profile' },
      { value: 'settings', label: 'Settings' },
    ]
    const { root, updates } = await renderModel('home', list)
    tab(root, 0).focus()
    await userEvent.keyboard('{ArrowRight}')
    await expect.poll(() => document.activeElement).toBe(tab(root, 2))
    await expect.poll(() => selected(root)).toBe(2)
    expect(panelText(root)).toEqual(['Profile panel (active)'])
    await userEvent.keyboard('{End}')
    await expect.poll(() => selected(root)).toBe(3)
    await userEvent.keyboard('{ArrowRight}')
    await expect.poll(() => selected(root)).toBe(0)
    await userEvent.keyboard('{ArrowLeft}')
    await expect.poll(() => selected(root)).toBe(3)
    await userEvent.keyboard('{Home}')
    await expect.poll(() => selected(root)).toBe(0)
    expect(document.activeElement).toBe(tab(root, 0))
    expect(updates).toEqual(['profile', 'settings', 'home', 'settings', 'home'])
    // Only the selected tab is in the Tab order.
    expect(tabs(root).map((t) => t.tabIndex)).toEqual([0, -1, -1, -1])
  })

  test('arrow keys follow a right-to-left layout', async () => {
    const updates: (string | undefined)[] = []
    const screen = await render({
      render: () =>
        h(TConfigProvider, { dir: 'rtl' }, () =>
          h(
            TTabs,
            {
              items,
              modelValue: 'home',
              'onUpdate:modelValue': (value: string | undefined) => {
                updates.push(value)
              },
            },
            { panel },
          ),
        ),
    })
    tab(screen.container, 0).focus()
    await userEvent.keyboard('{ArrowLeft}')
    await expect.poll(() => updates).toEqual(['profile'])
  })

  test('a disabled tab is marked and cannot be selected by a press', async () => {
    const list: TTabsItem[] = [
      { value: 'home', label: 'Home' },
      { value: 'off', label: 'Off', disabled: true },
    ]
    const { root, updates } = await renderModel('home', list)
    expect(tab(root, 1).disabled).toBe(true)
    await userEvent.click(tab(root, 1), { force: true })
    await nextTick()
    expect(updates).toEqual([])
    expect(selected(root)).toBe(0)
    expectClassContract(root)
    await expectNoAxeViolations(root)
  })

  test('keepMounted keeps hidden panels and their state; without it they unmount', async () => {
    const input = ({ item }: { item: TTabsItem }) =>
      h('input', { 'aria-label': item.label, class: 'form-control' })
    const kept = await render(TTabs, { props: { items, keepMounted: true }, slots: { panel: input } })
    const root = kept.container
    expect(root.querySelectorAll('input')).toHaveLength(3)
    expect(pane(root, 1).hidden).toBe(true)
    expect(getComputedStyle(pane(root, 1)).display).toBe('none')
    const field = element(pane(root, 0), 'input') as HTMLInputElement
    field.value = 'typed'
    await userEvent.click(tab(root, 1))
    await expect.poll(() => selected(root)).toBe(1)
    await userEvent.click(tab(root, 0))
    await expect.poll(() => selected(root)).toBe(0)
    expect((element(pane(root, 0), 'input') as HTMLInputElement).value).toBe('typed')
    await expectNoAxeViolations(root, tabContrast)
    cleanup()
    const plain = await render(TTabs, { props: { items }, slots: { panel: input } })
    expect(plain.container.querySelectorAll('input')).toHaveLength(1)
  })

  test('the tab slot replaces the trigger content with the item and its state', async () => {
    const screen = await render(TTabs, {
      props: { items, modelValue: 'profile' },
      slots: {
        tab: ({ item, active }: { item: TTabsItem; active: boolean }) =>
          h('span', { class: 'badge' }, `${item.label}${active ? '*' : ''}`),
        panel,
      },
    })
    expect(tabs(screen.container).map((t) => t.innerHTML)).toEqual([
      '<span class="badge">Home</span>',
      '<span class="badge">Profile*</span>',
      '<span class="badge">Settings</span>',
    ])
  })

  test('values with spaces and symbols still link each tab to its panel', async () => {
    const odd: TTabsItem[] = [
      { value: 'a b', label: 'Spaced' },
      { value: 'a\tb"c', label: 'Tabbed' },
      { value: '', label: 'Empty' },
      // A lone surrogate, which encodeURIComponent throws on.
      { value: '\uD800', label: 'Surrogate' },
      // The escaped form of 'a b', which must not share its id.
      { value: 'a%0020b', label: 'Escaped' },
    ]
    const { root, updates } = await renderModel('a\tb"c', odd)
    expect(selected(root)).toBe(1)
    const ids = new Set<string>()
    for (const [index, t] of tabs(root).entries()) {
      expect(t.id).not.toMatch(/\s/)
      ids.add(t.id)
      expect(document.getElementById(t.getAttribute('aria-controls') ?? '')).toBe(pane(root, index))
    }
    expect(ids.size).toBe(5)
    await userEvent.click(tab(root, 2))
    await expect.poll(() => updates).toEqual([''])
    await userEvent.click(tab(root, 0))
    await expect.poll(() => updates).toEqual(['', 'a b'])
  })

  test('renders with no Vue warnings, and with no tabs', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    try {
      const screen = await render(TTabs, { props: { items: [] } })
      expect(element(screen.container, 'ul').children).toHaveLength(0)
      expect(element(screen.container, '.tab-content').children).toHaveLength(0)
      expect(warn).not.toHaveBeenCalled()
    } finally {
      warn.mockRestore()
    }
  })
})
