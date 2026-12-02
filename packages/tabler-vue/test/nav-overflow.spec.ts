import { userEvent } from 'vitest/browser'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { cleanup, render } from 'vitest-browser-vue'
import { h, nextTick, ref, type Ref } from 'vue'
import { TConfigProvider, TNavOverflow, type TabsVariant, type TNavOverflowItem } from '../src/index'
import { fitNavItems } from '../src/components/nav-overflow'
import { expectNoAxeViolations } from './support/axe'
import { expectClassContract } from './support/class-contract'

declare const __TABLER_VUE_CORE__: string

const links: TNavOverflowItem[] = [
  { value: 'overview', label: 'Overview', href: '#overview' },
  { value: 'activity', label: 'Activity', href: '#activity' },
  { value: 'members', label: 'Members', href: '#members' },
  { value: 'billing', label: 'Billing', href: '#billing' },
  { value: 'integrations', label: 'Integrations', href: '#integrations' },
  { value: 'security', label: 'Security', href: '#security', disabled: true },
  { value: 'audit', label: 'Audit log', href: '#audit' },
  { value: 'settings', label: 'Settings', href: '#settings' },
]
const buttons: TNavOverflowItem[] = links.map(({ value, label, disabled }) =>
  disabled ? { value, label, disabled } : { value, label },
)
const labels = (list: readonly TNavOverflowItem[]) => list.map((item) => item.label)

function element(root: ParentNode, selector: string): HTMLElement {
  const found = root.querySelector<HTMLElement>(selector)
  if (!found) throw new Error(`Missing ${selector}`)
  return found
}
const text = (node: Element) => node.textContent.trim()
const list = (root: ParentNode) => element(root, 'nav > ul')
const rowLinks = (root: ParentNode) => [
  ...root.querySelectorAll<HTMLElement>('nav > ul > li:not(.dropdown) > .nav-link'),
]
const rowLabels = (root: ParentNode) => rowLinks(root).map(text)
const more = (root: ParentNode) => root.querySelector<HTMLButtonElement>('nav > ul > li.dropdown > .nav-link')
const menu = () => document.querySelector<HTMLElement>('.dropdown-menu.show')
const menuItems = () => [...document.querySelectorAll<HTMLElement>('.dropdown-menu.show [role="menuitem"]')]
const menuLabels = () => menuItems().map(text)
// Lets the observer deliver what it saw at mount, so a later change is the only thing left to notice.
const frames = async (count: number) => {
  for (let index = 0; index < count; index++) await new Promise((resolve) => requestAnimationFrame(resolve))
}
// The row never spills past its own width: every shown item and the trigger fit on one line.
const fits = (root: ParentNode) => list(root).scrollWidth <= list(root).clientWidth

// Widens the box, only if it must, until the row has room for one more item labelled `label` beside the items it
// shows and the trigger. How much room 360px leaves depends on the system font (Linux's DejaVu Sans is wider than
// macOS's), so the room is measured, never assumed. The row must still show the same items afterwards.
async function makeRoomFor(root: ParentNode, width: Ref<number>, label: string) {
  const row = list(root)
  const shown = rowLabels(root).length
  const trigger = row.lastElementChild
  if (!trigger?.matches('li.dropdown')) throw new Error('Missing the More item')

  const probe = document.createElement('ul')
  probe.className = row.className
  Object.assign(probe.style, { position: 'absolute', visibility: 'hidden', left: '0', top: '0' })
  document.body.append(probe)
  let itemWidth: number
  try {
    const source = rowLinks(root)[0]?.closest('li')
    if (!source) throw new Error('Missing the first shown item')
    const item = source.cloneNode(true)
    if (!(item instanceof HTMLElement)) throw new Error('Missing the cloned item')
    element(item, '.nav-link').textContent = label
    probe.append(item)
    const style = getComputedStyle(item)
    itemWidth =
      item.getBoundingClientRect().width +
      Number.parseFloat(style.marginLeft) +
      Number.parseFloat(style.marginRight)
  } finally {
    probe.remove()
  }

  const rowStyle = getComputedStyle(row)
  const gap = Number.parseFloat(rowStyle.columnGap) || 0
  const contentEnd =
    row.getBoundingClientRect().right -
    Number.parseFloat(rowStyle.paddingRight) -
    Number.parseFloat(rowStyle.borderRightWidth)
  const usedEnd =
    trigger.getBoundingClientRect().right + Number.parseFloat(getComputedStyle(trigger).marginRight)
  const slack = contentEnd - usedEnd
  const need = itemWidth + gap
  if (need > slack) {
    width.value += Math.ceil(need - slack) + 1
    await frames(3)
    await expect.poll(() => rowLabels(root).length).toBe(shown)
  }
}

// A parent that applies each update, as `v-model` does, inside a box whose width the test sets.
async function renderNav(
  options: {
    width?: number
    model?: string | undefined
    items?: readonly TNavOverflowItem[]
    variant?: TabsVariant
    slots?: Record<string, unknown>
    locale?: Record<string, string>
    dir?: 'ltr' | 'rtl'
  } = {},
) {
  const width = ref(options.width ?? 2000)
  const model = ref(options.model)
  const items = ref<readonly TNavOverflowItem[]>(options.items ?? links)
  const updates: (string | undefined)[] = []
  const selects: [string, Event][] = []
  // The model each select saw, to pin that select comes after the write.
  const seen: (string | undefined)[] = []
  const nav = () =>
    h(
      TNavOverflow,
      {
        items: items.value,
        label: 'Sections',
        id: 'sections',
        ...(options.variant ? { variant: options.variant } : {}),
        modelValue: model.value,
        'onUpdate:modelValue': (value: string | undefined) => {
          updates.push(value)
          model.value = value
        },
        onSelect: (value: string, event: Event) => {
          selects.push([value, event])
          seen.push(model.value)
        },
      },
      options.slots,
    )
  const screen = await render({
    render: () =>
      h(TConfigProvider, { locale: options.locale ?? {}, dir: options.dir ?? 'ltr' }, () =>
        h('div', { style: { width: `${String(width.value)}px` } }, [nav()]),
      ),
  })
  const root = screen.container
  await expect.poll(() => root.querySelector('nav > ul')).not.toBeNull()
  return { screen, root, width, model, items, updates, selects, seen }
}

async function openMore(root: ParentNode) {
  const trigger = more(root)
  if (!trigger) throw new Error('Missing the More trigger')
  await userEvent.click(trigger)
  await expect.poll(menu).not.toBeNull()
  return trigger
}

describe('fitNavItems', () => {
  test('keeps every item when the row holds them all, to a rounding error', () => {
    expect(fitNavItems([100, 100, 100], 50, 10, 320, -1)).toEqual([0, 1, 2])
    expect(fitNavItems([100.003, 100.003, 100.003], 50, 10, 320, -1)).toEqual([0, 1, 2])
    expect(fitNavItems([100.005, 100.005, 100.005], 50, 10, 320, -1)).toEqual([0, 1])
    expect(fitNavItems([], 50, 10, 0, -1)).toEqual([])
  })

  test('keeps the longest run from the start that fits beside the trigger, gaps counted', () => {
    // 100 + 10 + 100 + 10 + 50 = 270 fits in 300; a third item needs 380.
    expect(fitNavItems([100, 100, 100, 100], 50, 10, 300, -1)).toEqual([0, 1])
    // Without the gap the third would fit beside the trigger: 350 in 360.
    expect(fitNavItems([100, 100, 100, 100], 50, 0, 360, -1)).toEqual([0, 1, 2])
    expect(fitNavItems([100, 100, 100, 100], 50, 10, 269, -1)).toEqual([0])
  })

  test('stops at the first item that does not fit, never skipping it for a later, shorter one', () => {
    expect(fitNavItems([100, 300, 20, 20], 50, 0, 200, -1)).toEqual([0])
  })

  test('keeps the active item wherever it is, and fits the run from the start around it', () => {
    expect(fitNavItems([100, 100, 100, 100], 50, 10, 300, 3)).toEqual([0, 3])
    expect(fitNavItems([100, 100, 100, 100], 50, 10, 300, 1)).toEqual([0, 1])
    expect(fitNavItems([100, 100, 100, 100], 50, 10, 300, 0)).toEqual([0, 1])
  })

  test('keeps only the active item, or nothing, when no item fits beside the trigger', () => {
    expect(fitNavItems([100, 100, 100], 50, 10, 120, 2)).toEqual([2])
    expect(fitNavItems([100, 100, 100], 50, 10, 120, -1)).toEqual([])
    // An index no item has counts as no active item.
    expect(fitNavItems([100, 100, 100], 50, 10, 120, 7)).toEqual([])
  })
})

describe.each(['light', 'dark'])('%s nav overflow', (theme) => {
  // Tabler 1.6.0 colors an inactive tab #737373 in the dark theme, 3.78:1, under AA; 1.7.5 passes (the docs name it).
  const contrast =
    __TABLER_VUE_CORE__ === 'min' && theme === 'dark'
      ? { rules: { 'color-contrast': { enabled: false } } }
      : {}
  beforeEach(() => {
    document.documentElement.setAttribute('data-bs-theme', theme)
  })
  afterEach(() => {
    cleanup()
    document.documentElement.removeAttribute('data-bs-theme')
    history.replaceState(null, '', location.pathname + location.search)
  })

  test('renders Tabler nav markup with every item when the row holds them all', async () => {
    const { root } = await renderNav({ model: 'activity' })
    const nav = element(root, 'nav')
    // One root element, so attributes fall through to it.
    expect(nav.id).toBe('sections')
    expect(nav.getAttribute('aria-label')).toBe('Sections')
    expect(list(root).className).toBe('nav nav-tabs flex-nowrap text-nowrap')
    expect([...list(root).children].map((li) => li.className)).toEqual(links.map(() => 'nav-item'))
    expect(
      rowLinks(root).map((link) => [
        link.tagName,
        link.className,
        link.getAttribute('href'),
        link.getAttribute('aria-current'),
        link.getAttribute('aria-disabled'),
      ]),
    ).toEqual(
      links.map((item) => [
        'A',
        item.disabled ? 'nav-link disabled' : item.value === 'activity' ? 'nav-link active' : 'nav-link',
        item.disabled ? null : (item.href ?? null),
        item.value === 'activity' ? 'page' : null,
        item.disabled ? 'true' : null,
      ]),
    )
    expect(rowLabels(root)).toEqual(labels(links))
    expect(more(root)).toBeNull()
    expect(fits(root)).toBe(true)
    expectClassContract(root)
    await expectNoAxeViolations(root, contrast)
  })

  test('renders buttons for items without an href, marking the active one current', async () => {
    const { root } = await renderNav({ items: buttons, model: 'members' })
    expect(
      rowLinks(root).map((link) => [
        link.tagName,
        link.getAttribute('type'),
        link.className,
        link.getAttribute('aria-current'),
        (link as HTMLButtonElement).disabled,
      ]),
    ).toEqual(
      buttons.map((item) => [
        'BUTTON',
        'button',
        item.value === 'members' ? 'nav-link active' : 'nav-link',
        item.value === 'members' ? 'true' : null,
        item.disabled === true,
      ]),
    )
    await expectNoAxeViolations(root, contrast)
  })

  test('uses pills, and falls back to tabs for a variant it does not know', async () => {
    const pills = await renderNav({ variant: 'pills' })
    expect(list(pills.root).className).toBe('nav nav-pills flex-nowrap text-nowrap')
    cleanup()
    const unknown = await renderNav({ variant: 'underline' as TabsVariant })
    expect(list(unknown.root).className).toBe('nav nav-tabs flex-nowrap text-nowrap')
  })

  test('moves the items that do not fit into a More menu, in order, and the row fits', async () => {
    const { root } = await renderNav({ width: 360 })
    await expect.poll(() => more(root)).not.toBeNull()
    const trigger = more(root)
    expect(trigger?.tagName).toBe('BUTTON')
    expect(trigger?.className).toBe('nav-link dropdown-toggle')
    expect(trigger?.getAttribute('type')).toBe('button')
    expect(trigger?.getAttribute('aria-haspopup')).toBe('menu')
    expect(trigger?.getAttribute('aria-expanded')).toBe('false')
    expect(text(element(root, 'li.dropdown'))).toBe('More')
    expect(element(root, 'li.dropdown').className).toBe('nav-item dropdown')
    // The trigger is the row's last item.
    expect(list(root).lastElementChild).toBe(element(root, 'li.dropdown'))
    const shown = rowLabels(root)
    expect(shown.length).toBeGreaterThan(0)
    expect(shown.length).toBeLessThan(links.length)
    expect(shown).toEqual(labels(links).slice(0, shown.length))
    expect(fits(root)).toBe(true)

    await openMore(root)
    expect(trigger?.getAttribute('aria-expanded')).toBe('true')
    expect(menuLabels()).toEqual(labels(links).slice(shown.length))
    const hidden = links.slice(shown.length)
    expect(
      menuItems().map((item) => [
        item.tagName,
        item.className,
        item.getAttribute('href'),
        item.getAttribute('aria-disabled'),
      ]),
    ).toEqual(
      hidden.map((item) => [
        'A',
        item.disabled ? 'dropdown-item disabled' : 'dropdown-item',
        item.disabled ? null : (item.href ?? null),
        item.disabled ? 'true' : null,
      ]),
    )
    const content = menu()
    if (!content) throw new Error('Missing the menu')
    expectClassContract(root)
    expectClassContract(content)
    await expectNoAxeViolations(root, contrast)
    await expectNoAxeViolations(content, contrast)
    // The menu opens at the row's end, under the trigger, not across the row.
    const end = trigger?.getBoundingClientRect().right ?? 0
    expect(Math.abs(content.getBoundingClientRect().right - end)).toBeLessThan(2)
  })

  test('the row keeps as many items as fit: one more would not', async () => {
    const wide = await renderNav()
    const widths = [...list(wide.root).children].map((li) => li.getBoundingClientRect().width)
    cleanup()
    const { root } = await renderNav({ width: 360 })
    await expect.poll(() => more(root)).not.toBeNull()
    const shown = rowLabels(root).length
    const trigger = element(root, 'li.dropdown').getBoundingClientRect().width
    const next = widths[shown] ?? 0
    const used = [...list(root).children].reduce((sum, li) => sum + li.getBoundingClientRect().width, 0)
    expect(used).toBeLessThanOrEqual(list(root).clientWidth)
    expect(used + next).toBeGreaterThan(list(root).clientWidth)
    expect(trigger).toBeGreaterThan(0)
  })

  test('keeps the active item in the row, after the run from the start, wherever it is', async () => {
    const { root } = await renderNav({ width: 360, model: 'settings' })
    await expect.poll(() => more(root)).not.toBeNull()
    const shown = rowLabels(root)
    expect(shown.at(-1)).toBe('Settings')
    expect(shown.slice(0, -1)).toEqual(labels(links).slice(0, shown.length - 1))
    expect(element(root, '.nav-link.active').getAttribute('aria-current')).toBe('page')
    expect(fits(root)).toBe(true)
    await openMore(root)
    expect(menuLabels()).toEqual(labels(links).slice(shown.length - 1, -1))
  })

  test('keeps the active item even when nothing else fits', async () => {
    const { root } = await renderNav({ width: 40, model: 'integrations' })
    await expect.poll(() => more(root)).not.toBeNull()
    expect(rowLabels(root)).toEqual(['Integrations'])
    await openMore(root)
    expect(menuLabels()).toEqual(labels(links).filter((label) => label !== 'Integrations'))
  })

  test('choosing a menu item emits select, writes v-model, shows it in the row and returns focus', async () => {
    const { root, model, updates, selects, seen } = await renderNav({ width: 360, items: buttons })
    await expect.poll(() => more(root)).not.toBeNull()
    const trigger = await openMore(root)
    const target = menuItems().find((item) => text(item) === 'Settings')
    if (!target) throw new Error('Missing the Settings item')
    await userEvent.click(target)
    await expect.poll(menu).toBeNull()
    expect(updates).toEqual(['settings'])
    expect(model.value).toBe('settings')
    expect(selects.map(([value, event]) => [value, event instanceof Event])).toEqual([['settings', true]])
    expect(seen).toEqual(['settings'])
    await expect.poll(() => rowLabels(root).at(-1)).toBe('Settings')
    expect(element(root, '.nav-link.active').getAttribute('aria-current')).toBe('true')
    expect(fits(root)).toBe(true)
    await expect.poll(() => document.activeElement).toBe(more(root) ?? trigger)
  })

  test('a disabled menu item stays listed and cannot be chosen', async () => {
    const { root, updates, selects } = await renderNav({ width: 360, items: buttons })
    await expect.poll(() => more(root)).not.toBeNull()
    await openMore(root)
    const disabled = menuItems().find((item) => text(item) === 'Security')
    if (!disabled) throw new Error('Missing the Security item')
    expect(disabled.getAttribute('aria-disabled')).toBe('true')
    disabled.click()
    await nextTick()
    expect(updates).toEqual([])
    expect(selects).toEqual([])
  })

  test('a press on a row item emits select with its event and writes v-model; a disabled one does nothing', async () => {
    const { root, model, updates, selects, seen } = await renderNav({ items: buttons })
    const members = rowLinks(root).find((link) => text(link) === 'Members')
    const security = rowLinks(root).find((link) => text(link) === 'Security')
    if (!members || !security) throw new Error('Missing a row item')
    await userEvent.click(members)
    expect(updates).toEqual(['members'])
    expect(model.value).toBe('members')
    expect(selects.map(([value, event]) => [value, event.type])).toEqual([['members', 'click']])
    expect(seen).toEqual(['members'])
    security.click()
    await nextTick()
    expect(updates).toEqual(['members'])
    expect(selects).toHaveLength(1)
    // A button opens nothing elsewhere, so a modifier key does not change what a press does.
    rowLinks(root)
      .find((link) => text(link) === 'Activity')
      ?.dispatchEvent(new MouseEvent('click', { bubbles: true, shiftKey: true }))
    expect(updates).toEqual(['members', 'activity'])
  })

  test('a press on a link passes its click, so an app can take over the navigation', async () => {
    const prevented: boolean[] = []
    const { root, selects } = await renderNav()
    const billing = rowLinks(root).find((link) => text(link) === 'Billing')
    if (!billing) throw new Error('Missing the Billing link')
    billing.addEventListener('click', (event) => prevented.push(event.defaultPrevented))
    await userEvent.click(billing)
    expect(selects.map(([value]) => value)).toEqual(['billing'])
    expect(selects[0]?.[1]).toBeInstanceOf(MouseEvent)
    // The component never stops the browser's own navigation.
    expect(prevented).toEqual([false])
    expect(location.hash).toBe('#billing')
  })

  test('a press with a modifier key on a link is left to the browser, which opens it elsewhere', async () => {
    const { root, model, selects } = await renderNav({ model: 'overview' })
    const billing = rowLinks(root).find((link) => text(link) === 'Billing')
    if (!billing) throw new Error('Missing the Billing link')
    // Keeps the browser from opening a tab or window during the test.
    const stop = (event: Event) => {
      event.preventDefault()
    }
    window.addEventListener('click', stop)
    try {
      for (const key of ['ctrlKey', 'metaKey', 'shiftKey', 'altKey'])
        billing.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, [key]: true }))
    } finally {
      window.removeEventListener('click', stop)
    }
    expect(model.value).toBe('overview')
    expect(selects).toEqual([])
  })

  test('the keyboard reaches the row in order, then More, and the menu in order', async () => {
    const { root, model } = await renderNav({ width: 360, items: buttons })
    await expect.poll(() => more(root)).not.toBeNull()
    const shown = rowLabels(root).filter((label) => label !== 'Security')
    const reached: string[] = []
    for (let step = 0; step < shown.length + 1; step++) {
      await userEvent.tab()
      if (document.activeElement) reached.push(text(document.activeElement))
    }
    expect(reached).toEqual([...shown, 'More'])
    await userEvent.keyboard('{Enter}')
    await expect.poll(menu).not.toBeNull()
    const hidden = labels(buttons).slice(rowLabels(root).length)
    await expect.poll(() => document.activeElement && text(document.activeElement)).toBe(hidden[0])
    // Arrow keys walk the hidden items in their order, skipping the disabled one.
    const enabled = buttons.slice(rowLabels(root).length).filter((item) => !item.disabled)
    for (const item of enabled.slice(1)) {
      await userEvent.keyboard('{ArrowDown}')
      await expect.poll(() => document.activeElement && text(document.activeElement)).toBe(item.label)
    }
    await userEvent.keyboard('{Enter}')
    await expect.poll(menu).toBeNull()
    expect(model.value).toBe(enabled.at(-1)?.value)
    await expect.poll(() => document.activeElement).toBe(more(root))
    await userEvent.keyboard('{Enter}')
    await expect.poll(menu).not.toBeNull()
    await userEvent.keyboard('{Escape}')
    await expect.poll(menu).toBeNull()
    expect(document.activeElement).toBe(more(root))
  })

  test('follows its width: items move into the menu as it narrows and back as it widens', async () => {
    const errors: unknown[] = []
    const onError = (event: ErrorEvent) => errors.push(event.message)
    window.addEventListener('error', onError)
    try {
      const { root, width } = await renderNav({ width: 2000 })
      expect(more(root)).toBeNull()
      width.value = 360
      await expect.poll(() => more(root)).not.toBeNull()
      expect(fits(root)).toBe(true)
      const narrow = rowLabels(root).length
      width.value = 240
      await expect.poll(() => rowLabels(root).length).toBeLessThan(narrow)
      expect(fits(root)).toBe(true)
      width.value = 2000
      await expect.poll(() => more(root)).toBeNull()
      expect(rowLabels(root)).toEqual(labels(links))
      // A ResizeObserver loop would report an error on the window.
      await new Promise((resolve) => requestAnimationFrame(resolve))
      expect(errors).toEqual([])
    } finally {
      window.removeEventListener('error', onError)
    }
  })

  test('measures again when the items change', async () => {
    const { root, items } = await renderNav({ width: 360 })
    await expect.poll(() => more(root)).not.toBeNull()
    const before = rowLabels(root).length
    items.value = links.map((item, index) =>
      index === 0 ? { ...item, label: 'An overview with a much longer label' } : item,
    )
    await expect.poll(() => rowLabels(root).length).toBeLessThan(before)
    expect(fits(root)).toBe(true)
    items.value = links.slice(0, 2)
    await expect.poll(() => more(root)).toBeNull()
    expect(rowLabels(root)).toEqual(['Overview', 'Activity'])
    items.value = [...links, { value: 'exports', label: 'Exports', href: '#exports' }]
    await expect.poll(() => more(root)).not.toBeNull()
    expect(fits(root)).toBe(true)
    await openMore(root)
    expect(menuLabels().at(-1)).toBe('Exports')
  })

  test.each([
    ['a gap between items', '#sections > ul { column-gap: 150px }'],
    ['padding on the row', '#sections > ul { padding-inline: 200px }'],
    ['margins on each item', '#sections > ul > li { margin-inline: 75px }'],
  ])('fits inside the row when an app adds %s', async (_, css) => {
    const style = document.createElement('style')
    style.textContent = css
    document.head.append(style)
    try {
      const { root } = await renderNav({ width: 1000 })
      await expect.poll(() => more(root)).not.toBeNull()
      const row = list(root)
      const box = row.getBoundingClientRect()
      const end = box.right - Number.parseFloat(getComputedStyle(row).paddingRight)
      const last = row.lastElementChild
      if (!last) throw new Error('Missing the last item')
      const margin = Number.parseFloat(getComputedStyle(last).marginRight)
      expect(last.getBoundingClientRect().right + margin).toBeLessThanOrEqual(end + 0.5)
    } finally {
      style.remove()
    }
  })

  test('measures again for items that carry extra fields of the app, a cyclic one included', async () => {
    const cyclic: Record<string, unknown> = {}
    cyclic.self = cyclic
    const own = (list: readonly TNavOverflowItem[]) => list.map((item) => ({ ...item, meta: cyclic }))
    const { root, items, width } = await renderNav({ width: 360, items: own(links) })
    await expect.poll(() => more(root)).not.toBeNull()
    const shown = rowLabels(root).length
    await makeRoomFor(root, width, 'X')
    items.value = own(links.map((item, index) => (index === shown ? { ...item, label: 'X' } : item)))
    await expect.poll(() => rowLabels(root).includes('X')).toBe(true)
  })

  test('takes items back when a shown item shrinks, which only its own observer sees', async () => {
    const count = ref(30)
    const { root } = await renderNav({
      width: 500,
      model: 'overview',
      slots: {
        item: ({ item, menu: inMenu }: { item: TNavOverflowItem; menu: boolean }) =>
          item.value === 'overview' && !inMenu ? [item.label, ' ', 'x'.repeat(count.value)] : item.label,
      },
    })
    await expect.poll(() => more(root)).not.toBeNull()
    const before = rowLabels(root).length
    await frames(3)
    count.value = 0
    await expect.poll(() => rowLabels(root).length).toBeGreaterThan(before)
    expect(fits(root)).toBe(true)
  })

  test('keeps focus on an open menu item while the row measures again', async () => {
    const { root, items } = await renderNav({ width: 360, items: buttons })
    await expect.poll(() => more(root)).not.toBeNull()
    more(root)?.focus()
    await userEvent.keyboard('{Enter}')
    await expect.poll(() => menuItems()[0]).toBeDefined()
    const focused = menuItems()[0]
    await expect.poll(() => document.activeElement).toBe(focused)
    // The last item, which stays hidden, gets a longer label: the row measures again with the menu open.
    items.value = buttons.map((item, index) =>
      index === buttons.length - 1 ? { ...item, label: 'Settings 2' } : item,
    )
    await expect.poll(() => menuLabels().at(-1)).toBe('Settings 2')
    expect(document.activeElement).toBe(focused)
    expect(menu()).not.toBeNull()
  })

  test('measures again when a hidden item changes, which no observer sees', async () => {
    const { root, items, width } = await renderNav({ width: 360 })
    await expect.poll(() => more(root)).not.toBeNull()
    const shown = rowLabels(root).length
    await makeRoomFor(root, width, 'X')
    // The first hidden item becomes short enough to fit, and only a new measurement can tell.
    items.value = links.map((item, index) => (index === shown ? { ...item, label: 'X' } : item))
    await expect.poll(() => rowLabels(root).includes('X')).toBe(true)
    expect(fits(root)).toBe(true)
  })

  test('measures again when a shown item resizes, as when its slot content grows', async () => {
    const count = ref(1)
    const { root } = await renderNav({
      width: 420,
      slots: {
        item: ({ item, menu: inMenu }: { item: TNavOverflowItem; menu: boolean }) =>
          item.value === 'overview' && !inMenu ? [item.label, ' ', 'x'.repeat(count.value)] : item.label,
      },
    })
    await expect.poll(() => more(root)).not.toBeNull()
    const before = rowLabels(root).length
    count.value = 40
    await expect.poll(() => rowLabels(root).length).toBeLessThan(before)
    expect(fits(root)).toBe(true)
  })

  test('the item slot fills each item in the row and in the menu, told which it is', async () => {
    const seen: string[] = []
    const { root } = await renderNav({
      width: 360,
      model: 'overview',
      slots: {
        item: ({
          item,
          active,
          menu: inMenu,
        }: {
          item: TNavOverflowItem
          active: boolean
          menu: boolean
        }) => {
          seen.push(`${item.value}:${String(active)}:${String(inMenu)}`)
          return h('span', { class: inMenu ? 'menu-label' : 'row-label' }, item.label)
        },
      },
    })
    await expect.poll(() => more(root)).not.toBeNull()
    expect(root.querySelector('.nav-link.active .row-label')?.textContent).toBe('Overview')
    expect(seen).toContain('overview:true:false')
    await openMore(root)
    expect(menuItems().every((item) => item.querySelector('.menu-label'))).toBe(true)
    expect(seen).toContain('settings:false:true')
  })

  test('names the trigger from the locale', async () => {
    const { root } = await renderNav({ width: 360, locale: { more: 'Plus' } })
    await expect.poll(() => more(root)).not.toBeNull()
    expect(text(element(root, 'li.dropdown'))).toBe('Plus')
  })

  test('fits the row in a right-to-left layout too', async () => {
    const { root } = await renderNav({ width: 360, dir: 'rtl' })
    await expect.poll(() => more(root)).not.toBeNull()
    expect(fits(root)).toBe(true)
    expect(rowLabels(root)).toEqual(labels(links).slice(0, rowLabels(root).length))
    await openMore(root)
    expect(menuLabels()).toEqual(labels(links).slice(rowLabels(root).length))
  })

  test('cancels its pending frame when it unmounts', async () => {
    const requested: [number, FrameRequestCallback][] = []
    const request = vi
      .spyOn(window, 'requestAnimationFrame')
      .mockImplementation((callback) => requested.push([requested.length + 1, callback]))
    const cancel = vi.spyOn(window, 'cancelAnimationFrame')
    try {
      const { screen, width } = await renderNav({ width: 2000 })
      width.value = 360
      // The component's own frame callback is its resize check.
      await expect.poll(() => requested.find(([, callback]) => callback.name === 'check')).toBeDefined()
      const [id, check] = requested.find(([, callback]) => callback.name === 'check') ?? [0, () => undefined]
      await screen.unmount()
      expect(cancel).toHaveBeenCalledWith(id)
      expect(() => {
        check(0)
      }).not.toThrow()
    } finally {
      request.mockRestore()
      cancel.mockRestore()
    }
  })

  test('stops observing its size when it unmounts', async () => {
    const disconnect = vi.spyOn(ResizeObserver.prototype, 'disconnect')
    try {
      const { screen } = await renderNav({ width: 360 })
      const before = disconnect.mock.calls.length
      await screen.unmount()
      expect(disconnect.mock.calls.length).toBe(before + 1)
    } finally {
      disconnect.mockRestore()
    }
  })
})
