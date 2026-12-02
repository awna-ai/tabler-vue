import { afterEach, beforeEach, describe, expect, test } from 'vitest'
import { cleanup, render } from 'vitest-browser-vue'
import { h } from 'vue'
import {
  TBreadcrumb,
  TConfigProvider,
  TPageHeader,
  type BreadcrumbItem,
  type BreadcrumbSeparator,
} from '../src/index'
import { expectNoAxeViolations } from './support/axe'
import { expectClassContract } from './support/class-contract'

function element(root: Element, selector: string): HTMLElement {
  const found = root.querySelector<HTMLElement>(selector)
  if (!found) throw new Error(`Missing ${selector}`)
  return found
}

const items = [
  { label: 'Home', href: '/' },
  { label: 'Library', href: '/library' },
  { label: 'Data', href: '/data' },
] as const satisfies readonly BreadcrumbItem[]

describe.each(['light', 'dark'])('%s breadcrumb', (theme) => {
  beforeEach(() => {
    document.documentElement.setAttribute('data-bs-theme', theme)
  })
  afterEach(() => {
    cleanup()
    document.documentElement.removeAttribute('data-bs-theme')
  })

  test('current page is text and only the preceding items link', async () => {
    const screen = await render(TBreadcrumb, { props: { items } })
    const list = element(screen.container, 'nav[aria-label="Breadcrumb"] > ol.breadcrumb')
    expect(list.children).toHaveLength(3)
    expect([...list.children].every((item) => item.matches('li.breadcrumb-item'))).toBe(true)
    expect(element(list, 'li:nth-child(1) > a').getAttribute('href')).toBe('/')
    expect(element(list, 'li:nth-child(2) > a').getAttribute('href')).toBe('/library')
    const current = element(list, 'li:last-child')
    expect(current.classList.contains('active')).toBe(true)
    expect(current.getAttribute('aria-current')).toBe('page')
    expect(current.querySelector('a')).toBeNull()
    expect(current.textContent).toBe('Data')
    expect(list.querySelectorAll('[aria-current]')).toHaveLength(1)
  })

  test('separators, muted links and disabled items follow Tabler markup', async () => {
    const props: InstanceType<typeof TBreadcrumb>['$props'] = { items }
    const screen = await render(TBreadcrumb, { props })
    const list = element(screen.container, 'ol')
    const second = element(list, 'li:nth-child(2)')
    expect(getComputedStyle(second, '::before').content).toBe('"/"')
    for (const separator of ['dots', 'arrows', 'bullets'] as const) {
      await screen.rerender({ separator })
      expect(list.className).toBe(`breadcrumb breadcrumb-${separator}`)
      expectClassContract(list)
      if (separator === 'arrows') expect(getComputedStyle(second, '::before').content).toBe('"›"')
    }
    for (const separator of ['slash', 'unknown', 'toString']) {
      await screen.rerender({ separator: separator as BreadcrumbSeparator })
      expect(list.className).toBe('breadcrumb')
    }
    // Inherited function values normalize to no class in Vue; an inherited string pins the guard.
    Object.defineProperty(Object.prototype, 'inheritedBreadcrumbSeparator', {
      value: 'breadcrumb-dots',
      configurable: true,
    })
    try {
      await screen.rerender({ separator: 'inheritedBreadcrumbSeparator' as BreadcrumbSeparator })
      expect(list.className).toBe('breadcrumb')
    } finally {
      Reflect.deleteProperty(Object.prototype, 'inheritedBreadcrumbSeparator')
    }
    await screen.rerender({
      muted: true,
      items: [items[0], { ...items[1], disabled: true }, { ...items[2], disabled: true }],
    })
    expect(list.classList.contains('breadcrumb-muted')).toBe(true)
    expect(second.classList.contains('disabled')).toBe(true)
    expect(second.querySelector('a')).toBeNull()
    expect(second.textContent).toBe('Library')
    const last = element(list, 'li:last-child')
    expect(last.classList.contains('active')).toBe(true)
    expect(last.classList.contains('disabled')).toBe(false)
  })

  test('landmark name uses label or locale and nav false integrates with a page header', async () => {
    const props: InstanceType<typeof TBreadcrumb>['$props'] = { items, label: 'You are here' }
    const screen = await render(TBreadcrumb, { props })
    expect(element(screen.container, 'nav').getAttribute('aria-label')).toBe('You are here')
    await screen.rerender({ label: '   ' })
    expect(element(screen.container, 'nav').getAttribute('aria-label')).toBe('Breadcrumb')
    await screen.rerender({ nav: false })
    expect(screen.container.firstElementChild?.tagName).toBe('OL')
    expect(screen.container.querySelector('nav')).toBeNull()
    const configured = await render(TConfigProvider, {
      props: { locale: { breadcrumb: 'Path' } },
      slots: { default: () => h(TBreadcrumb, { items }) },
    })
    expect(element(configured.container, 'nav').getAttribute('aria-label')).toBe('Path')
    const nested = await render(TPageHeader, {
      props: { title: 'Data' },
      slots: { breadcrumb: () => h(TBreadcrumb, { items, nav: false }) },
    })
    expect(nested.container.querySelectorAll('nav')).toHaveLength(1)
    expect(nested.container.querySelector('nav > ol.breadcrumb')).not.toBeNull()
  })

  test('consumer attributes reach the root without overriding the landmark name', async () => {
    const props: InstanceType<typeof TBreadcrumb>['$props'] = { items }
    const screen = await render(TBreadcrumb, {
      props,
      attrs: { id: 'breadcrumb', 'data-test': 'path', name: 'Consumer name' },
    })
    const nav = element(screen.container, 'nav')
    expect(nav.getAttribute('id')).toBe('breadcrumb')
    expect(nav.getAttribute('data-test')).toBe('path')
    expect(nav.getAttribute('aria-label')).toBe('Breadcrumb')
    await screen.rerender({ nav: false })
    const list = element(screen.container, 'ol')
    expect(list.getAttribute('id')).toBe('breadcrumb')
    expect(list.getAttribute('data-test')).toBe('path')
  })

  test('item slot receives item index and current while the list owns semantics', async () => {
    const screen = await render(TBreadcrumb, {
      props: { items },
      slots: {
        item: ({ item, index, current }: { item: BreadcrumbItem; index: number; current: boolean }) =>
          h('span', { class: 'custom' }, `${item.label}:${String(index)}:${String(current)}`),
      },
    })
    expect([...screen.container.querySelectorAll('.custom')].map((item) => item.textContent)).toEqual([
      'Home:0:false',
      'Library:1:false',
      'Data:2:true',
    ])
    expect(screen.container.querySelector('a')).toBeNull()
    expect(element(screen.container, 'li:last-child').getAttribute('aria-current')).toBe('page')
  })

  test('empty items render no navigation or list', async () => {
    const screen = await render(TBreadcrumb, { props: { items: [] } })
    expect(screen.container.querySelector('nav')).toBeNull()
    expect(screen.container.querySelector('ol')).toBeNull()
  })

  test('default breadcrumb passes axe with contrast and the class contract', async () => {
    const screen = await render({ render: () => h('main', [h(TBreadcrumb, { items })]) })
    expectClassContract(screen.container)
    await expectNoAxeViolations(screen.container)
  })
})
