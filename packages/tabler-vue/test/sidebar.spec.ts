import { page, userEvent } from 'vitest/browser'
import { afterEach, beforeEach, describe, expect, test } from 'vitest'
import { cleanup, render } from 'vitest-browser-vue'
import { h } from 'vue'
import {
  TConfigProvider,
  TAvatar,
  TDropdown,
  TDropdownItem,
  TNavbar,
  TPage,
  TSidebar,
  type NavLinkAttrs,
  type SidebarExpand,
  type TNavItem,
  type TSidebarEntry,
} from '../src/index'
import { expectNoAxeViolations } from './support/axe'
import { expectClassContract } from './support/class-contract'

function element(root: ParentNode, selector: string): HTMLElement {
  const found = root.querySelector<HTMLElement>(selector)
  if (!found) throw new Error(`Missing ${selector}`)
  return found
}

async function settled(check: () => void): Promise<void> {
  await expect
    .poll(() => {
      try {
        check()
        return true
      } catch {
        return false
      }
    })
    .toBe(true)
}

async function atWidth(width: number, run: () => Promise<void>): Promise<void> {
  const previous = { width: window.innerWidth, height: window.innerHeight }
  try {
    await page.viewport(width, 800)
    await run()
  } finally {
    await page.viewport(previous.width, previous.height)
  }
}

const items: TNavItem[] = [
  { key: 'home', label: 'Home', href: '/home', active: true },
  { key: 'reports', label: 'Reports', href: '/reports', badge: { label: 'New', color: 'red' } },
  {
    key: 'more',
    label: 'More',
    children: [
      { key: 'settings', label: 'Settings', href: '/settings' },
      { key: 'billing', label: 'Billing', href: '/billing' },
      { key: 'locked-child', label: 'Locked', href: '/locked', disabled: true },
    ],
  },
  { key: 'archive', label: 'Archive', href: '/archive', disabled: true },
]

const slots = { brand: () => h('a', { href: '/' }, 'Acme') }

function group(root: ParentNode, nth = 1): { li: HTMLElement; button: HTMLButtonElement; menu: HTMLElement } {
  const li = root.querySelectorAll<HTMLElement>('ul.navbar-nav > li.dropdown')[nth - 1]
  if (!li) throw new Error(`Missing group ${String(nth)}`)
  const button = element(li, ':scope > button.nav-link.dropdown-toggle') as HTMLButtonElement
  const menu = element(li, ':scope > .dropdown-menu')
  return { li, button, menu }
}

describe.each(['light', 'dark'])('%s sidebar', (theme) => {
  beforeEach(() => {
    document.documentElement.setAttribute('data-bs-theme', theme)
  })
  afterEach(() => {
    cleanup()
    document.documentElement.removeAttribute('data-bs-theme')
  })

  test('section headings are direct list entries, text only, and never groups', async () => {
    await atWidth(1280, async () => {
      const entries: TSidebarEntry[] = [
        { key: 'overview', heading: 'Overview' },
        { key: 'home', label: 'Home', href: '/' },
        { key: 'components', heading: '<b>Components</b>' },
        { key: 'active', label: 'Active', children: [{ key: 'a', label: 'A', active: true }] },
        { key: 'closed', label: 'Closed', children: [{ key: 'b', label: 'B' }] },
      ]
      const screen = await render(TSidebar, { props: { items: entries } })
      const list = element(screen.container, '.navbar-collapse ul.navbar-nav')
      expect([...list.children].map((entry) => entry.className)).toEqual([
        'nav-section-title',
        'nav-item',
        'nav-section-title',
        'nav-item dropdown active',
        'nav-item dropdown',
      ])
      const headings = [...list.querySelectorAll<HTMLElement>(':scope > li.nav-section-title')]
      expect(headings.map((entry) => entry.textContent)).toEqual(['Overview', '<b>Components</b>'])
      expect(headings.every((entry) => entry.children.length === 0)).toBe(true)
      const first = element(list, ':scope > li.nav-section-title')
      expect(getComputedStyle(first).display).toBe('block')
      expect(getComputedStyle(first).marginTop).toBe('0px')
      expect([...list.querySelectorAll('[aria-expanded="true"]')]).toHaveLength(1)
      expect(group(screen.container).button.getAttribute('aria-controls')).toMatch(/-group-3$/)
    })
    cleanup()
    await atWidth(500, async () => {
      const screen = await render(TSidebar, { props: { items: [{ key: 'overview', heading: 'Overview' }] } })
      await userEvent.click(element(screen.container, '.navbar-toggler'))
      await settled(() => {
        expect(element(screen.container, '.navbar-collapse').classList.contains('show')).toBe(true)
      })
      expect(
        getComputedStyle(element(screen.container, '.navbar-collapse li.nav-section-title')).display,
      ).toBe('block')
    })
  })

  test.each([false, true])(
    'footer uses Tabler structure and stays at the foot of the column, end=%s',
    async (end) => {
      await atWidth(1280, async () => {
        const bare = await render(TSidebar)
        expect(bare.container.querySelector('.navbar-footer')).toBeNull()
        cleanup()
        const screen = await render(TSidebar, {
          props: { items, end },
          slots: { ...slots, footer: () => h('button', { type: 'button', class: 'nav-link' }, 'User') },
        })
        const root = element(screen.container, 'aside')
        const container = element(root, ':scope > .container-fluid')
        expect([...container.children].map((child) => child.className)).toEqual([
          'navbar-toggler',
          'navbar-brand navbar-brand-autodark',
          'navbar-footer',
          'navbar-collapse collapse',
        ])
        const footer = element(container, ':scope > div.navbar-footer')
        expect(element(footer, ':scope > ul.navbar-nav > li.nav-item.dropup > button').textContent).toBe(
          'User',
        )
        expect(
          Math.abs(footer.getBoundingClientRect().bottom - root.getBoundingClientRect().bottom),
        ).toBeLessThanOrEqual(1)
        expect(footer.getBoundingClientRect().top).toBeGreaterThanOrEqual(
          element(root, '.navbar-collapse ul').getBoundingClientRect().bottom,
        )
      })
    },
  )

  test('footer remains in the phone top bar with its title hidden', async () => {
    await atWidth(500, async () => {
      const screen = await render(TSidebar, {
        props: { items },
        slots: {
          ...slots,
          footer: () =>
            h('button', { type: 'button', class: 'nav-link' }, [
              h(TAvatar, { size: 'sm', initials: 'AL' }),
              h('div', { class: 'nav-link-title' }, 'Alex'),
            ]),
        },
      })
      const footer = element(screen.container, '.navbar-footer')
      expect(footer.getBoundingClientRect().height).toBeGreaterThan(0)
      expect(getComputedStyle(element(footer, '.nav-link-title')).display).toBe('none')
      expect(element(screen.container, '.navbar-toggler').getAttribute('aria-expanded')).toBe('false')
      const top = footer.getBoundingClientRect().top
      await userEvent.click(element(screen.container, '.navbar-toggler'))
      await settled(() => {
        expect(element(screen.container, '.navbar-collapse').classList.contains('show')).toBe(true)
      })
      expect(footer.getBoundingClientRect().top).toBe(top)
      expect(top).toBeLessThan(element(screen.container, '.navbar-collapse').getBoundingClientRect().top)
    })
  })

  test.each([{}, { dark: true }, { end: true }, { dark: true, end: true }])(
    'headings and a footer menu pass axe and the class contract: %o',
    async (variant) => {
      await atWidth(1280, async () => {
        const screen = await render(TSidebar, {
          props: {
            ...variant,
            items: [
              { key: 'overview', heading: 'Overview' },
              { key: 'home', label: 'Home', href: '/' },
            ],
          },
          slots: {
            ...slots,
            footer: () =>
              h(
                TDropdown,
                { side: 'top' },
                {
                  trigger: () =>
                    h('button', { type: 'button', class: 'nav-link' }, [
                      h(TAvatar, { size: 'sm', initials: 'AL' }),
                      h('div', { class: 'nav-link-title' }, [
                        'Alex',
                        h('div', { class: 'small text-secondary' }, 'Member'),
                      ]),
                    ]),
                  default: () => h(TDropdownItem, null, () => 'Profile'),
                },
              ),
          },
        })
        // In a light sidebar Tabler's own secondary colour, on the section title and the avatar's initials, measures
        // just under AA's 4.5:1 (the docs' Color contrast section); contrast is checked wherever the sidebar is dark.
        const rules =
          theme === 'light' && variant.dark !== true ? { 'color-contrast': { enabled: false } } : {}
        await expectNoAxeViolations(document.body, { rules })
        expectClassContract(screen.container)
        const trigger = element(screen.container, '.navbar-footer button')
        const avatar = element(trigger, '.avatar')
        await userEvent.click(trigger)
        await expect.poll(() => document.querySelector('[role="menu"]')).not.toBeNull()
        await expect.poll(() => trigger.getAttribute('aria-expanded')).toBe('true')
        await expect.poll(() => trigger.getAnimations({ subtree: true }).length).toBe(0)
        // The menu is portalled to the body, outside the test's landmarks, as in the dropdown spec.
        // The open trigger's avatar initials measure just under 4.5:1 in Tabler's theme (see the docs' Color contrast section).
        await expectNoAxeViolations(
          { include: [document.body], exclude: [avatar] },
          { rules: { ...rules, region: { enabled: false } } },
        )
        expectClassContract(document.body)
      })
    },
  )

  test('markup follows Tabler vertical navbar and omits an absent brand', async () => {
    const screen = await render(TSidebar, { props: { items, id: 'side' }, slots })
    const root = element(screen.container, 'aside')
    expect(root.id).toBe('side')
    expect(root.className).toBe('navbar navbar-vertical navbar-expand-lg')
    expect(root.hasAttribute('data-bs-theme')).toBe(false)
    const container = element(root, ':scope > .container-fluid')
    expect([...container.children].map((child) => child.className)).toEqual([
      'navbar-toggler',
      'navbar-brand navbar-brand-autodark',
      'navbar-collapse collapse',
    ])
    const nav = element(container, '.navbar-collapse > nav')
    expect(nav.getAttribute('aria-label')).toBe('Sidebar')
    const list = element(nav, ':scope > ul.navbar-nav')
    expect([...list.children].map((child) => child.className)).toEqual([
      'nav-item active',
      'nav-item',
      'nav-item dropdown',
      'nav-item',
    ])
    expect(element(container, '.navbar-brand > a').textContent).toBe('Acme')

    const bare = await render(TSidebar, { props: { items, tag: 'div' } })
    const bareRoot = element(bare.container, 'div.navbar-vertical')
    expect(
      [...element(bareRoot, ':scope > .container-fluid').children].map((child) => child.className),
    ).toEqual(['navbar-toggler', 'navbar-collapse collapse'])
  })

  test('expand breakpoints, placement and dark map to Tabler classes', async () => {
    const expected: Record<SidebarExpand, string> = {
      sm: 'navbar-expand-sm',
      md: 'navbar-expand-md',
      lg: 'navbar-expand-lg',
      xl: 'navbar-expand-xl',
      xxl: 'navbar-expand-xxl',
      always: 'navbar-expand',
    }
    const props: InstanceType<typeof TSidebar>['$props'] = { items }
    const screen = await render(TSidebar, { props })
    const root = element(screen.container, 'aside')
    for (const [expand, name] of Object.entries(expected)) {
      await screen.rerender({ expand: expand as SidebarExpand })
      expect(root.className).toBe(`navbar navbar-vertical ${name}`)
      expect(root.querySelector('.navbar-toggler') === null).toBe(expand === 'always')
    }
    // `never` is the navbar's, not the sidebar's: Tabler styles a vertical navbar only with an expand class.
    for (const key of ['never', 'unknown', 'constructor', '__proto__', 'toString']) {
      await screen.rerender({ expand: key as SidebarExpand })
      expect(root.className).toBe('navbar navbar-vertical navbar-expand-lg')
    }
    await screen.rerender({ expand: 'lg', end: true, dark: true })
    expect(root.className).toBe('navbar navbar-vertical navbar-expand-lg navbar-right')
    expect(root.getAttribute('data-bs-theme')).toBe('dark')
    await screen.rerender({ tag: 'section' as 'div' })
    expect(screen.container.querySelector('aside.navbar-vertical')).not.toBeNull()
  })

  test('at a wide viewport it is a column at the inline start, or the end, with its menu shown', async () => {
    await atWidth(1280, async () => {
      const props: InstanceType<typeof TSidebar>['$props'] = { items }
      const screen = await render(TSidebar, { props, slots })
      const root = element(screen.container, 'aside')
      const toggler = element(root, '.navbar-toggler')
      const collapse = element(root, '.navbar-collapse')
      const box = root.getBoundingClientRect()
      const width = Number.parseFloat(getComputedStyle(root).getPropertyValue('--tblr-sidebar-width'))
      expect(width).toBeGreaterThan(0)
      expect(box.width).toBeCloseTo(
        width * Number.parseFloat(getComputedStyle(document.documentElement).fontSize),
        0,
      )
      expect(box.left).toBe(0)
      expect(box.height).toBeGreaterThan(box.width)
      expect(getComputedStyle(toggler).display).toBe('none')
      expect(collapse.getBoundingClientRect().height).toBeGreaterThan(0)
      await screen.rerender({ end: true })
      expect(Math.round(root.getBoundingClientRect().right)).toBe(document.documentElement.clientWidth)
    })
  })

  test('under its breakpoint the toggler opens and closes the collapse', async () => {
    await atWidth(500, async () => {
      const screen = await render(TSidebar, { props: { items }, slots })
      const toggler = element(screen.container, '.navbar-toggler')
      const collapse = element(screen.container, '.navbar-collapse')
      expect(toggler.getAttribute('type')).toBe('button')
      expect(toggler.getAttribute('aria-label')).toBe('Toggle navigation')
      expect(toggler.getAttribute('aria-controls')).toBe(collapse.id)
      expect(collapse.id).not.toBe('')
      expect(toggler.getAttribute('aria-expanded')).toBe('false')
      expect(getComputedStyle(toggler).display).not.toBe('none')
      expect(collapse.getBoundingClientRect().height).toBe(0)
      await userEvent.click(toggler)
      expect(toggler.getAttribute('aria-expanded')).toBe('true')
      await settled(() => {
        expect(collapse.className).toBe('navbar-collapse collapse show')
      })
      expect(collapse.getBoundingClientRect().height).toBeGreaterThan(0)
      expect(screen.emitted('update:open')?.at(-1)).toEqual([true])
      await userEvent.click(toggler)
      expect(toggler.getAttribute('aria-expanded')).toBe('false')
      await settled(() => {
        expect(collapse.className).toBe('navbar-collapse collapse')
      })
    })
  })

  test('under its breakpoint a group opens in place inside the open menu, the current one already open', async () => {
    await atWidth(500, async () => {
      const current: TNavItem[] = [
        { key: 'home', label: 'Home', href: '/home' },
        {
          key: 'more',
          label: 'More',
          children: [{ key: 'settings', label: 'Settings', href: '/settings', active: true }],
        },
        { key: 'other', label: 'Other', children: [{ key: 'x', label: 'X', href: '/x' }] },
        { key: 'last', label: 'Last', href: '/last' },
      ]
      const screen = await render(TSidebar, { props: { items: current, open: true } })
      const collapse = element(screen.container, '.navbar-collapse')
      await settled(() => {
        expect(collapse.className).toBe('navbar-collapse collapse show')
      })
      const more = group(screen.container, 1)
      expect(more.button.getAttribute('aria-expanded')).toBe('true')
      expect(getComputedStyle(more.menu).display).not.toBe('none')
      expect(getComputedStyle(more.menu).position).toBe('static')
      const other = group(screen.container, 2)
      const last = element(screen.container, 'ul.navbar-nav > li:nth-child(4)')
      const before = last.getBoundingClientRect().top
      await userEvent.click(other.button)
      expect(other.button.getAttribute('aria-expanded')).toBe('true')
      expect(getComputedStyle(other.menu).position).toBe('static')
      expect(last.getBoundingClientRect().top - before).toBeCloseTo(
        other.menu.getBoundingClientRect().height,
        0,
      )
    })
  })

  test('always-expanded sidebars show the menu with no toggler', async () => {
    const screen = await render(TSidebar, { props: { items, expand: 'always' } })
    expect(screen.container.querySelector('.navbar-toggler')).toBeNull()
    expect(element(screen.container, '.navbar-collapse').className).toBe('navbar-collapse collapse show')
  })

  test('leaf items carry their link, current page, badge, icon and disabled state', async () => {
    const screen = await render(TSidebar, {
      props: { items: [...items, { key: 'raw', label: '<b>x</b>' }] },
      slots: { icon: ({ item }: { item: TNavItem }) => h('svg', { class: 'icon', 'data-key': item.key }) },
    })
    const links = [
      ...screen.container.querySelectorAll<HTMLElement>('ul.navbar-nav > li:not(.dropdown) > .nav-link'),
    ]
    const [home, reports, archive, raw] = links
    if (!home || !reports || !archive || !raw) throw new Error('Missing nav links')
    expect(home.tagName).toBe('A')
    expect(home.getAttribute('href')).toBe('/home')
    expect(home.getAttribute('aria-current')).toBe('page')
    expect(reports.getAttribute('aria-current')).toBeNull()
    expect(element(home, '.nav-link-title').textContent).toBe('Home')
    expect(element(home, '.nav-link-icon > svg').dataset['key']).toBe('home')
    const badge = element(reports, '.badge')
    expect(badge.textContent).toBe('New')
    expect(badge.className).toBe('badge bg-red text-red-fg badge-sm')
    expect(archive.hasAttribute('href')).toBe(false)
    expect(archive.className).toBe('nav-link disabled')
    expect(archive.getAttribute('aria-disabled')).toBe('true')
    expect(archive.getAttribute('tabindex')).toBe('-1')
    expect(raw.tagName).toBe('SPAN')
    expect(element(raw, '.nav-link-title').textContent).toBe('<b>x</b>')
    expect(raw.querySelector('b')).toBeNull()
    expect(element(group(screen.container).button, '.nav-link-icon > svg').dataset['key']).toBe('more')

    const plain = await render(TSidebar, { props: { items } })
    expect(plain.container.querySelector('.nav-link-icon')).toBeNull()
  })

  test('a group opens in place, in the flow, from the mouse and the keyboard', async () => {
    await atWidth(1280, async () => {
      const screen = await render(TSidebar, { props: { items }, slots })
      const { li, button, menu } = group(screen.container)
      expect(button.getAttribute('type')).toBe('button')
      expect(element(button, '.nav-link-title').textContent).toBe('More')
      expect(li.className).toBe('nav-item dropdown')
      expect(button.getAttribute('aria-expanded')).toBe('false')
      expect(button.getAttribute('aria-controls')).toBe(menu.id)
      expect(menu.id).not.toBe('')
      expect(menu.className).toBe('dropdown-menu')
      expect(getComputedStyle(menu).display).toBe('none')
      const next = element(screen.container, 'ul.navbar-nav > li:nth-child(4)')
      const before = next.getBoundingClientRect().top

      await userEvent.click(button)
      expect(button.getAttribute('aria-expanded')).toBe('true')
      expect(button.className).toBe('nav-link dropdown-toggle show')
      expect(menu.className).toBe('dropdown-menu show')
      expect(getComputedStyle(menu).display).not.toBe('none')
      expect(getComputedStyle(menu).position).toBe('static')
      expect(next.getBoundingClientRect().top - before).toBeCloseTo(menu.getBoundingClientRect().height, 0)
      const children = [...menu.querySelectorAll<HTMLElement>(':scope > a.dropdown-item')]
      expect(children.map((link) => link.getAttribute('href'))).toEqual(['/settings', '/billing', null])
      expect(children.map((link) => link.textContent)).toEqual(['Settings', 'Billing', 'Locked'])
      expect(children[2]?.className).toBe('dropdown-item disabled')
      expect(children[2]?.getAttribute('aria-disabled')).toBe('true')
      expect(children[2]?.getAttribute('tabindex')).toBe('-1')
      expect(screen.container.querySelector('[role="menu"]')).toBeNull()

      button.focus()
      await userEvent.tab()
      expect(document.activeElement?.getAttribute('href')).toBe('/settings')
      button.focus()
      await userEvent.keyboard('{Enter}')
      expect(button.getAttribute('aria-expanded')).toBe('false')
      expect(getComputedStyle(menu).display).toBe('none')
      await userEvent.tab()
      expect(document.activeElement?.getAttribute('href')).not.toBe('/settings')
      button.focus()
      await userEvent.keyboard(' ')
      expect(button.getAttribute('aria-expanded')).toBe('true')
    })
  })

  test('the active section starts open, a newly active one opens too, and a disabled parent stays shut', async () => {
    const sections: TNavItem[] = [
      { key: 'a', label: 'A', children: [{ key: 'a1', label: 'A1', href: '/a1', active: true }] },
      { key: 'b', label: 'B', children: [{ key: 'b1', label: 'B1', href: '/b1' }] },
      {
        key: 'c',
        label: 'C',
        disabled: true,
        active: true,
        children: [{ key: 'c1', label: 'C1', href: '/c1' }],
      },
    ]
    const props: InstanceType<typeof TSidebar>['$props'] = { items: sections, expand: 'always' }
    const screen = await render(TSidebar, { props })
    const a = group(screen.container, 1)
    const b = group(screen.container, 2)
    const c = group(screen.container, 3)
    expect(a.li.className).toBe('nav-item dropdown active')
    expect(a.button.getAttribute('aria-expanded')).toBe('true')
    expect(a.menu.className).toBe('dropdown-menu show')
    const current = element(a.menu, 'a.dropdown-item')
    expect(current.className).toBe('dropdown-item active')
    expect(current.getAttribute('aria-current')).toBe('page')
    expect(b.button.getAttribute('aria-expanded')).toBe('false')
    expect(c.button.disabled).toBe(true)
    expect(c.button.getAttribute('aria-expanded')).toBe('false')
    await userEvent.click(c.button, { force: true })
    expect(c.button.getAttribute('aria-expanded')).toBe('false')

    await screen.rerender({
      items: [
        { key: 'a', label: 'A', children: [{ key: 'a1', label: 'A1', href: '/a1' }] },
        { key: 'b', label: 'B', children: [{ key: 'b1', label: 'B1', href: '/b1', active: true }] },
        sections[2] as TNavItem,
      ],
    })
    expect(b.button.getAttribute('aria-expanded')).toBe('true')
    expect(a.button.getAttribute('aria-expanded')).toBe('true')
    expect(a.li.className).toBe('nav-item dropdown')
    await userEvent.click(a.button)
    expect(a.button.getAttribute('aria-expanded')).toBe('false')
  })

  test('a current group the user closed stays closed while its section stays current', async () => {
    const sections: TNavItem[] = [
      { key: 'a', label: 'A', children: [{ key: 'a1', label: 'A1', href: '/a1', active: true }] },
      { key: 'b', label: 'B', href: '/b' },
    ]
    const props: InstanceType<typeof TSidebar>['$props'] = { items: sections, expand: 'always' }
    const screen = await render(TSidebar, { props })
    const a = group(screen.container, 1)
    expect(a.button.getAttribute('aria-expanded')).toBe('true')
    await userEvent.click(a.button)
    expect(a.button.getAttribute('aria-expanded')).toBe('false')
    // A new list with the same current section (a recomputed badge) leaves the closed group closed.
    await screen.rerender({
      items: [sections[0] as TNavItem, { key: 'b', label: 'B', href: '/b', badge: { label: '3' } }],
    })
    expect(element(screen.container, 'li:nth-child(2) .badge').textContent).toBe('3')
    expect(a.button.getAttribute('aria-expanded')).toBe('false')
    // Leaving the section and coming back to it opens it again.
    await screen.rerender({
      items: [{ key: 'a', label: 'A', children: [{ key: 'a1', label: 'A1', href: '/a1' }] }],
    })
    await screen.rerender({ items: sections })
    expect(a.button.getAttribute('aria-expanded')).toBe('true')
  })

  test('the item slot replaces the link for a leaf and a group child', async () => {
    const seen: Array<{ key: string; menu: boolean; active: boolean; linkClass: string }> = []
    const attrs = new Map<string, NavLinkAttrs>()
    const screen = await render(TSidebar, {
      props: { items, expand: 'always' },
      slots: {
        item: (props: {
          item: TNavItem
          active: boolean
          menu: boolean
          linkClass: string
          attrs: NavLinkAttrs
        }) => {
          attrs.set(props.item.key, props.attrs)
          seen.push({
            key: props.item.key,
            menu: props.menu,
            active: props.active,
            linkClass: props.linkClass,
          })
          return h('a', { class: props.linkClass, href: `#router-${props.item.key}` }, props.item.label)
        },
      },
    })
    expect(element(screen.container, 'li.nav-item.active > a').getAttribute('href')).toBe('#router-home')
    expect(seen.find((entry) => entry.key === 'home')).toEqual({
      key: 'home',
      menu: false,
      active: true,
      linkClass: 'nav-link',
    })
    expect(seen.find((entry) => entry.key === 'archive')?.linkClass).toBe('nav-link disabled')
    expect(attrs.get('home')).toEqual({ href: '/home', 'aria-current': 'page' })
    expect(attrs.get('archive')).toEqual({ 'aria-disabled': true, tabindex: -1 })
    expect(element(group(screen.container).menu, 'a').getAttribute('href')).toBe('#router-settings')
    expect(seen.find((entry) => entry.key === 'settings')).toEqual({
      key: 'settings',
      menu: true,
      active: false,
      linkClass: 'dropdown-item',
    })
    expect(seen.find((entry) => entry.key === 'locked-child')?.linkClass).toBe('dropdown-item disabled')
  })

  test('labels come from the locale and the label prop', async () => {
    const screen = await render(TConfigProvider, {
      props: { locale: { sidebar: 'Seitenleiste', navbarToggle: 'Menu' } },
      slots: { default: () => h(TSidebar, { items }) },
    })
    expect(element(screen.container, 'nav').getAttribute('aria-label')).toBe('Seitenleiste')
    expect(element(screen.container, '.navbar-toggler').getAttribute('aria-label')).toBe('Menu')
    const named = await render(TSidebar, { props: { items, label: 'Sections' } })
    expect(element(named.container, 'nav').getAttribute('aria-label')).toBe('Sections')
    const blank = await render(TSidebar, { props: { items, label: '  ' } })
    expect(element(blank.container, 'nav').getAttribute('aria-label')).toBe('Sidebar')
  })

  test('passes axe and the class contract closed and open, and beside a navbar in a page', async () => {
    // Tabler's solid red badge is under AA at the small size (its palette), so the sweep uses the primary badge.
    const axeItems = items.map((item) =>
      item.badge ? { ...item, badge: { label: 'New', color: 'primary' as const } } : item,
    )
    await atWidth(1280, async () => {
      const props: InstanceType<typeof TSidebar>['$props'] = { items: axeItems, dark: theme === 'dark' }
      const screen = await render(TSidebar, { props, slots })
      await expectNoAxeViolations(screen.container)
      expectClassContract(screen.container)
      await userEvent.click(group(screen.container).button)
      await expectNoAxeViolations(screen.container)
      expectClassContract(screen.container)
      await screen.rerender({ end: true })
      expectClassContract(screen.container)
    })
    await atWidth(500, async () => {
      const screen = await render(TSidebar, { props: { items: axeItems, open: true }, slots })
      await settled(() => {
        expect(element(screen.container, '.navbar-collapse').classList.contains('show')).toBe(true)
      })
      await expectNoAxeViolations(screen.container)
    })
    await atWidth(1280, async () => {
      // Tabler hides a vertical navbar beside an expanding top navbar that is also a child of `.page`, so the top
      // navbar goes in the page wrapper, through TPage's `header` slot, as the docs say.
      const shell = await render(TPage, {
        slots: {
          sidebar: () => h(TSidebar, { items: axeItems, dark: true }, slots),
          header: () => h(TNavbar, { items: axeItems.slice(0, 2) }),
          default: () => h('p', 'Body'),
        },
      })
      const aside = element(shell.container, 'aside.navbar-vertical')
      expect(getComputedStyle(aside).display).not.toBe('none')
      const asideBox = aside.getBoundingClientRect()
      expect(asideBox.width).toBeGreaterThan(0)
      expect(element(shell.container, 'header.navbar').getBoundingClientRect().left).toBeGreaterThanOrEqual(
        Math.floor(asideBox.right),
      )
      const names = [...shell.container.querySelectorAll('nav')].map((nav) => nav.getAttribute('aria-label'))
      expect(names).toEqual(['Sidebar', 'Main'])
      await expectNoAxeViolations(shell.container)
    })
  })
})
