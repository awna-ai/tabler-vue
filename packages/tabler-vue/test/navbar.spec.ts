import { page, userEvent } from 'vitest/browser'
import { afterEach, beforeEach, describe, expect, test } from 'vitest'
import { cleanup, render } from 'vitest-browser-vue'
import { h } from 'vue'
import { TConfigProvider, TNavbar, type NavLinkAttrs, type NavbarExpand, type TNavItem } from '../src/index'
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

const items: TNavItem[] = [
  { key: 'home', label: 'Home', href: '/home', active: true },
  { key: 'reports', label: 'Reports', href: '/reports', badge: { label: 'New', color: 'red' } },
  {
    key: 'more',
    label: 'More',
    children: [
      { key: 'settings', label: 'Settings', href: '/settings' },
      { key: 'billing', label: 'Billing', href: '/billing' },
    ],
  },
  { key: 'archive', label: 'Archive', href: '/archive', disabled: true },
]

const slots = {
  brand: () => h('a', { href: '/' }, 'Acme'),
  end: () => h('div', { class: 'nav-item' }, h('a', { class: 'nav-link', href: '/me' }, 'Profile')),
}

describe.each(['light', 'dark'])('%s navbar', (theme) => {
  beforeEach(() => {
    document.documentElement.setAttribute('data-bs-theme', theme)
  })
  afterEach(() => {
    cleanup()
    document.documentElement.removeAttribute('data-bs-theme')
  })

  test('markup follows Tabler navbar and omits absent slots', async () => {
    const screen = await render(TNavbar, { props: { items, id: 'top' }, slots })
    const root = element(screen.container, 'header')
    expect(root.id).toBe('top')
    expect(root.className).toBe('navbar navbar-expand-md')
    expect(root.hasAttribute('data-bs-theme')).toBe(false)
    const container = element(root, ':scope > .container-xl')
    expect([...container.children].map((child) => child.className)).toEqual([
      'navbar-toggler',
      'navbar-brand navbar-brand-autodark',
      'navbar-nav flex-row order-md-last',
      'navbar-collapse collapse',
    ])
    const collapse = element(container, '.navbar-collapse')
    const nav = element(collapse, ':scope > nav')
    expect(nav.getAttribute('aria-label')).toBe('Main')
    const list = element(nav, ':scope > ul.navbar-nav')
    expect([...list.children].map((child) => child.className)).toEqual([
      'nav-item active',
      'nav-item',
      'nav-item dropdown',
      'nav-item',
    ])
    expect(element(container, '.navbar-brand > a').textContent).toBe('Acme')
    expect(element(container, '.order-md-last .nav-link').textContent).toBe('Profile')

    const bare = await render(TNavbar, { props: { items, container: false, tag: 'div' } })
    const bareRoot = element(bare.container, 'div.navbar')
    expect([...bareRoot.children].map((child) => child.className)).toEqual([
      'navbar-toggler',
      'navbar-collapse collapse',
    ])
  })

  test('expand breakpoints, style flags and dark map to Tabler classes', async () => {
    const expected: Record<NavbarExpand, string> = {
      sm: 'navbar-expand-sm',
      md: 'navbar-expand-md',
      lg: 'navbar-expand-lg',
      xl: 'navbar-expand-xl',
      xxl: 'navbar-expand-xxl',
      always: 'navbar-expand',
      never: '',
    }
    const props: InstanceType<typeof TNavbar>['$props'] = { items }
    const screen = await render(TNavbar, { props, slots })
    const root = element(screen.container, 'header')
    for (const [expand, name] of Object.entries(expected)) {
      await screen.rerender({ expand: expand as NavbarExpand })
      expect(root.className).toBe(name ? `navbar ${name}` : 'navbar')
      const order = element(root, '.navbar-nav.flex-row')
      expect(order.className).toBe(
        expand === 'never'
          ? 'navbar-nav flex-row'
          : `navbar-nav flex-row order-${expand === 'always' ? '' : `${expand}-`}last`,
      )
      expect(root.querySelector('.navbar-toggler') === null).toBe(expand === 'always')
    }
    for (const key of ['unknown', 'constructor', '__proto__', 'toString']) {
      await screen.rerender({ expand: key as NavbarExpand })
      expect(root.className).toBe('navbar navbar-expand-md')
    }
    await screen.rerender({ expand: 'md', sticky: true, transparent: true, overlap: true, dark: true })
    expect(root.className).toBe('navbar navbar-expand-md sticky-top navbar-transparent navbar-overlap')
    expect(root.getAttribute('data-bs-theme')).toBe('dark')
    await screen.rerender({ tag: 'section' as 'div' })
    expect(screen.container.querySelector('header.navbar')).not.toBeNull()
  })

  test('the toggler opens and closes the collapse with its state and controls', async () => {
    const previous = { width: window.innerWidth, height: window.innerHeight }
    try {
      await page.viewport(500, 800)
      const screen = await render(TNavbar, { props: { items }, slots })
      const toggler = element(screen.container, '.navbar-toggler')
      const collapse = element(screen.container, '.navbar-collapse')
      expect(toggler.tagName).toBe('BUTTON')
      expect(toggler.getAttribute('type')).toBe('button')
      expect(toggler.getAttribute('aria-label')).toBe('Toggle navigation')
      expect(toggler.getAttribute('aria-controls')).toBe(collapse.id)
      expect(collapse.id).not.toBe('')
      expect(toggler.getAttribute('aria-expanded')).toBe('false')
      expect(element(toggler, ':scope > span').className).toBe('navbar-toggler-icon')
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

      toggler.focus()
      await userEvent.keyboard('{Enter}')
      expect(toggler.getAttribute('aria-expanded')).toBe('true')
      await userEvent.keyboard(' ')
      expect(toggler.getAttribute('aria-expanded')).toBe('false')
      await settled(() => {
        expect(collapse.className).toBe('navbar-collapse collapse')
      })

      await page.viewport(1280, 800)
      await settled(() => {
        expect(getComputedStyle(toggler).display).toBe('none')
      })
      expect(collapse.getBoundingClientRect().height).toBeGreaterThan(0)
      expect(getComputedStyle(element(collapse, 'a.nav-link')).display).not.toBe('none')
    } finally {
      await page.viewport(previous.width, previous.height)
    }
  })

  test('a change of open above the breakpoint keeps the visible menu at rest', async () => {
    const previous = { width: window.innerWidth, height: window.innerHeight }
    try {
      await page.viewport(1280, 800)
      const props: InstanceType<typeof TNavbar>['$props'] = { items, open: false }
      const screen = await render(TNavbar, { props })
      const collapse = element(screen.container, '.navbar-collapse')
      const height = collapse.getBoundingClientRect().height
      expect(height).toBeGreaterThan(0)
      await screen.rerender({ open: true })
      expect(collapse.className).toBe('navbar-collapse collapse show')
      expect(collapse.getBoundingClientRect().height).toBe(height)
      await screen.rerender({ open: false })
      expect(collapse.className).toBe('navbar-collapse collapse')
      expect(collapse.getBoundingClientRect().height).toBe(height)
      // Under the breakpoint the toggler shows, and the same change moves the panel's height again.
      await page.viewport(500, 800)
      await screen.rerender({ open: true })
      expect(collapse.className).toBe('navbar-collapse collapsing')
      await settled(() => {
        expect(collapse.className).toBe('navbar-collapse collapse show')
      })
    } finally {
      await page.viewport(previous.width, previous.height)
    }
  })

  test('always-expanded navbars show the menu with no toggler', async () => {
    const screen = await render(TNavbar, { props: { items, expand: 'always' } })
    expect(screen.container.querySelector('.navbar-toggler')).toBeNull()
    expect(element(screen.container, '.navbar-collapse').className).toBe('navbar-collapse collapse show')
  })

  test('leaf items carry their link, current page, badge, icon and disabled state', async () => {
    const screen = await render(TNavbar, {
      props: { items: [...items, { key: 'raw', label: '<b>x</b>' }] },
      slots: { icon: ({ item }: { item: TNavItem }) => h('svg', { class: 'icon', 'data-key': item.key }) },
    })
    const links = [...screen.container.querySelectorAll<HTMLElement>('ul.navbar-nav > li > .nav-link')]
    const [home, reports, more, archive, raw] = links
    if (!home || !reports || !more || !archive || !raw) throw new Error('Missing nav links')
    expect(home.tagName).toBe('A')
    expect(home.getAttribute('href')).toBe('/home')
    expect(home.getAttribute('aria-current')).toBe('page')
    expect(reports.getAttribute('aria-current')).toBeNull()
    expect(element(home, '.nav-link-title').textContent).toBe('Home')
    expect(element(home, '.nav-link-icon > svg').dataset['key']).toBe('home')
    const badge = element(reports, '.badge')
    expect(badge.textContent).toBe('New')
    expect(badge.className).toBe('badge bg-red text-red-fg badge-sm')
    expect(archive.tagName).toBe('A')
    expect(archive.hasAttribute('href')).toBe(false)
    expect(archive.className).toBe('nav-link disabled')
    expect(archive.getAttribute('aria-disabled')).toBe('true')
    expect(archive.getAttribute('tabindex')).toBe('-1')
    expect(raw.tagName).toBe('SPAN')
    expect(element(raw, '.nav-link-title').textContent).toBe('<b>x</b>')
    expect(raw.querySelector('b')).toBeNull()

    const plain = await render(TNavbar, { props: { items } })
    expect(plain.container.querySelector('.nav-link-icon')).toBeNull()
  })

  test('a parent opens its children in a dropdown from the mouse and the keyboard', async () => {
    const screen = await render(TNavbar, { props: { items, expand: 'always' } })
    const parent = element(screen.container, 'li.dropdown')
    const trigger = element(parent, 'button.nav-link.dropdown-toggle')
    expect(trigger.getAttribute('type')).toBe('button')
    expect(element(trigger, '.nav-link-title').textContent).toBe('More')
    expect(parent.classList.contains('active')).toBe(false)

    await userEvent.click(trigger)
    const menu = await expect
      .element(page.getByRole('menu'))
      .toBeVisible()
      .then(() => element(document, '.dropdown-menu'))
    const children = [...menu.querySelectorAll<HTMLAnchorElement>('a.dropdown-item')]
    expect(children.map((link) => link.getAttribute('href'))).toEqual(['/settings', '/billing'])
    expect(children.map((link) => link.textContent)).toEqual(['Settings', 'Billing'])
    await userEvent.keyboard('{Escape}')
    await expect.element(page.getByRole('menu')).not.toBeInTheDocument()
    expect(document.activeElement).toBe(trigger)

    trigger.focus()
    await userEvent.keyboard('{ArrowDown}')
    await expect.element(page.getByRole('menu')).toBeVisible()
    await userEvent.keyboard('{Escape}')
    await expect.element(page.getByRole('menu')).not.toBeInTheDocument()

    const activeChild: TNavItem[] = [
      {
        key: 'more',
        label: 'More',
        badge: { label: 'Beta', color: 'blue' },
        children: [{ key: 'settings', label: 'Settings', href: '/settings', active: true }],
      },
      { key: 'locked', label: 'Locked', disabled: true, children: [{ key: 'x', label: 'X', href: '/x' }] },
    ]
    await screen.rerender({ items: activeChild })
    expect(element(screen.container, 'li.dropdown').className).toBe('nav-item dropdown active')
    const parentBadge = element(screen.container, 'li.dropdown button .badge')
    expect(parentBadge.textContent).toBe('Beta')
    expect(parentBadge.className).toBe('badge bg-blue text-blue-fg badge-sm')
    expect((element(screen.container, 'li.dropdown:nth-child(2) button') as HTMLButtonElement).disabled).toBe(
      true,
    )
    await userEvent.click(element(screen.container, 'li.dropdown button'))
    await expect.element(page.getByRole('menu')).toBeVisible()
    const current = element(document, '.dropdown-menu a.dropdown-item')
    expect(current.className).toBe('dropdown-item active')
    expect(current.getAttribute('aria-current')).toBe('page')
    await userEvent.keyboard('{Escape}')
  })

  test('the item slot replaces the link in the bar and in a menu', async () => {
    const seen: Array<{ key: string; menu: boolean; active: boolean; linkClass: string }> = []
    const attrs = new Map<string, NavLinkAttrs>()
    const screen = await render(TNavbar, {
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
    expect(attrs.get('reports')).toEqual({ href: '/reports', 'aria-current': undefined })
    expect(attrs.get('archive')).toEqual({ 'aria-disabled': true, tabindex: -1 })
    await userEvent.click(element(screen.container, 'li.dropdown button'))
    await expect.element(page.getByRole('menu')).toBeVisible()
    expect(element(document, '.dropdown-menu a').getAttribute('href')).toBe('#router-settings')
    expect(seen.find((entry) => entry.key === 'settings')).toEqual({
      key: 'settings',
      menu: true,
      active: false,
      linkClass: 'dropdown-item',
    })
    await userEvent.keyboard('{Escape}')
  })

  test('labels come from the locale and the label prop', async () => {
    const screen = await render(TConfigProvider, {
      props: { locale: { navbar: 'Principal', navbarToggle: 'Menu' } },
      slots: { default: () => h(TNavbar, { items }) },
    })
    expect(element(screen.container, 'nav').getAttribute('aria-label')).toBe('Principal')
    expect(element(screen.container, '.navbar-toggler').getAttribute('aria-label')).toBe('Menu')
    const named = await render(TNavbar, { props: { items, label: 'Sections' } })
    expect(element(named.container, 'nav').getAttribute('aria-label')).toBe('Sections')
  })

  test('tab order runs toggler and brand, then the end slot and the items', async () => {
    const previous = { width: window.innerWidth, height: window.innerHeight }
    try {
      await page.viewport(1280, 800)
      const screen = await render(TNavbar, { props: { items }, slots })
      element(screen.container, '.navbar-brand > a').focus()
      await userEvent.tab()
      expect(document.activeElement?.textContent).toBe('Profile')
      await userEvent.tab()
      expect(document.activeElement?.getAttribute('href')).toBe('/home')
      await page.viewport(500, 800)
      element(screen.container, '.navbar-brand > a').focus()
      await userEvent.tab({ shift: true })
      expect(document.activeElement?.className).toBe('navbar-toggler')
    } finally {
      await page.viewport(previous.width, previous.height)
    }
  })

  test('passes axe and the class contract closed and open', async () => {
    // Tabler's solid red badge is 4.46:1 at the small size, under AA (its palette, named in the badge docs), so the
    // contrast sweep uses the primary badge, which passes.
    const axeItems = items.map((item) =>
      item.badge ? { ...item, badge: { label: 'New', color: 'primary' as const } } : item,
    )
    const screen = await render(TNavbar, {
      props: { items: axeItems, sticky: true, dark: theme === 'dark' },
      slots,
    })
    await expectNoAxeViolations(screen.container)
    expectClassContract(screen.container)
    await userEvent.click(element(screen.container, '.navbar-toggler'))
    await settled(() => {
      expect(element(screen.container, '.navbar-collapse').classList.contains('show')).toBe(true)
    })
    await expectNoAxeViolations(screen.container)
    await userEvent.click(element(screen.container, 'li.dropdown button'))
    await expect.element(page.getByRole('menu')).toBeVisible()
    const menu = element(document, '.dropdown-menu')
    await expectNoAxeViolations(menu)
    expectClassContract(menu)
    await userEvent.keyboard('{Escape}')
  })

  test('a bar in the other theme from the page passes axe', async () => {
    const screen = await render(TNavbar, {
      props: {
        items: [items[0], items[1]]
          .filter((item) => item !== undefined)
          .map((item) =>
            item.badge ? { ...item, badge: { label: 'New', color: 'primary' as const } } : item,
          ),
        dark: theme === 'light',
      },
      slots,
    })
    if (theme === 'dark') element(screen.container, 'header').setAttribute('data-bs-theme', 'light')
    await expectNoAxeViolations(screen.container)
  })
})
