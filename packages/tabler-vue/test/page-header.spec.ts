import { page } from 'vitest/browser'
import { afterEach, beforeEach, describe, expect, test } from 'vitest'
import { cleanup, render } from 'vitest-browser-vue'
import { h } from 'vue'
import {
  TBadge,
  TButton,
  TConfigProvider,
  TPageHeader,
  type PageHeaderContainer,
  type PageHeaderLevel,
} from '../src/index'
import { expectNoAxeViolations } from './support/axe'
import { expectClassContract } from './support/class-contract'

function element(root: Element, selector: string): HTMLElement {
  const found = root.querySelector<HTMLElement>(selector)
  if (!found) throw new Error(`Missing ${selector}`)
  return found
}

const breadcrumb = () =>
  h('ol', { class: 'breadcrumb' }, [
    h('li', { class: 'breadcrumb-item' }, h('a', { href: '/' }, 'Home')),
    h('li', { class: 'breadcrumb-item', 'aria-current': 'page' }, 'Invoices'),
  ])
const slots = {
  pretitle: () => 'Overview',
  subtitle: () => 'Open invoices',
  'title-end': () => h(TBadge, { color: 'green', variant: 'light' }, () => 'Ready'),
  breadcrumb,
  actions: () => [h(TButton, null, () => 'Create'), h(TButton, null, () => 'Export')],
}

describe.each(['light', 'dark'])('%s page header', (theme) => {
  beforeEach(() => {
    document.documentElement.setAttribute('data-bs-theme', theme)
  })
  afterEach(() => {
    cleanup()
    document.documentElement.removeAttribute('data-bs-theme')
  })

  test('markup uses the Tabler hierarchy and omits absent optional content', async () => {
    const props: InstanceType<typeof TPageHeader>['$props'] & { id: string } = {
      title: 'Invoices',
      pretitle: 'Overview',
      subtitle: 'Open invoices',
      id: 'header',
    }
    const screen = await render(TPageHeader, { props })
    const root = element(screen.container, '.page-header')
    expect(root.tagName).toBe('DIV')
    expect(root.id).toBe('header')
    expect(root.firstElementChild?.className).toBe('container-xl')
    const row = element(root, '.container-xl > .row.g-2.align-items-center')
    expect(row.firstElementChild?.className).toBe('col')
    expect([...element(row, '.col').children].map((child) => child.className)).toEqual([
      'page-pretitle',
      'page-title flex-wrap gap-2',
      'page-subtitle',
    ])
    expect(element(row, 'h2.page-title').textContent).toBe('Invoices')
    expect(element(row, '.page-pretitle').textContent).toBe('Overview')
    expect(element(row, '.page-subtitle').textContent).toBe('Open invoices')
    await screen.rerender({ container: 'fluid', level: 1 })
    expect(root.firstElementChild?.className).toBe('container-fluid')
    expect(root.querySelector('h1.page-title')).not.toBeNull()
    expect(root.querySelector('h2')).toBeNull()
    await screen.rerender({ container: false })
    expect(root.firstElementChild?.tagName).toBe('DIV')
    expect(root.firstElementChild?.hasAttribute('class')).toBe(false)
    expect(root.querySelector('[class*="container-"]')).toBeNull()
    for (const key of ['unknown', 'constructor', '__proto__', 'toString']) {
      await screen.rerender({
        container: key as PageHeaderContainer,
        level: key as unknown as PageHeaderLevel,
      })
      expect(root.firstElementChild?.className).toBe('container-xl')
      expect(root.querySelector('h2.page-title')).not.toBeNull()
    }
    const plain = await render(TPageHeader, { props: { title: 'Invoices', level: 3 } })
    expect(plain.container.querySelector('h3.page-title')).not.toBeNull()
    expect(plain.container.querySelector('.page-pretitle')).toBeNull()
    expect(plain.container.querySelector('.page-subtitle')).toBeNull()
  })

  test('slots replace text, position content and label the breadcrumb from locale', async () => {
    const screen = await render(TPageHeader, {
      props: { title: 'Invoices', pretitle: 'Replaced pretitle', subtitle: 'Replaced subtitle' },
      slots,
    })
    const root = screen.container
    expect(element(root, '.page-pretitle').textContent).toBe('Overview')
    expect(element(root, '.page-subtitle').textContent).toBe('Open invoices')
    expect(root.textContent).not.toContain('Replaced')
    const heading = element(root, '.page-title')
    expect(heading.firstElementChild?.textContent).toBe('Invoices')
    expect(heading.children[1]?.classList.contains('badge')).toBe(true)
    const nav = element(root, 'nav[aria-label="Breadcrumb"]')
    expect(nav.querySelector('ol.breadcrumb')).not.toBeNull()
    expect(nav.compareDocumentPosition(heading) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(element(root, '.col-md-auto > .btn-list').textContent).toBe('CreateExport')
    const configured = await render(TConfigProvider, {
      props: { locale: { breadcrumb: 'You are here' } },
      slots: { default: () => h(TPageHeader, { title: 'Invoices' }, { breadcrumb }) },
    })
    expect(configured.container.querySelector('nav[aria-label="You are here"]')).not.toBeNull()
    const plain = await render(TPageHeader, { props: { title: 'Invoices' } })
    expect(plain.container.querySelector('nav')).toBeNull()
    expect(plain.container.querySelector('.col-md-auto')).toBeNull()
    expect(plain.container.querySelector('.btn-list')).toBeNull()
  })

  test('actions wrap below the title when narrow and align at the end when wide', async () => {
    const previous = { width: window.innerWidth, height: window.innerHeight }
    try {
      await page.viewport(375, 800)
      const screen = await render(TPageHeader, {
        props: { title: 'Invoices' },
        slots: { actions: slots.actions },
      })
      const heading = element(screen.container, '.page-title')
      const actions = element(screen.container, '.col-md-auto')
      expect(actions.getBoundingClientRect().top).toBeGreaterThanOrEqual(
        heading.getBoundingClientRect().bottom,
      )
      await page.viewport(1280, 800)
      expect(actions.getBoundingClientRect().top).toBeLessThan(heading.getBoundingClientRect().bottom)
      expect(
        Math.abs(
          actions.getBoundingClientRect().right -
            element(screen.container, '.row').getBoundingClientRect().right,
        ),
      ).toBeLessThanOrEqual(1)
    } finally {
      await page.viewport(previous.width, previous.height)
    }
  })

  test('long titles and unbroken tokens wrap without horizontal overflow', async () => {
    const previous = { width: window.innerWidth, height: window.innerHeight }
    try {
      await page.viewport(375, 800)
      const screen = await render(TPageHeader, { props: { title: 'Invoices' } })
      const root = element(screen.container, '.page-header')
      const singleLine = element(root, '.page-title').getBoundingClientRect().height
      await screen.rerender({ title: Array.from({ length: 40 }, () => 'Invoices').join(' ') })
      expect(element(root, '.page-title').getBoundingClientRect().height).toBeGreaterThanOrEqual(
        singleLine * 2,
      )
      expect(root.scrollWidth).toBeLessThanOrEqual(root.clientWidth)
      await screen.rerender({ title: 'W'.repeat(200) })
      expect(root.scrollWidth).toBeLessThanOrEqual(root.clientWidth)
      expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(window.innerWidth)
    } finally {
      await page.viewport(previous.width, previous.height)
    }
  })

  test('every slot passes axe and the class contract', async () => {
    const screen = await render({ render: () => h('main', [h(TPageHeader, { title: 'Invoices' }, slots)]) })
    expect(element(screen.container, 'nav').getAttribute('aria-label')).toBe('Breadcrumb')
    expectClassContract(screen.container)
    // Upstream Tabler's palette is outside this behaviour sweep; theme work owns contrast.
    await expectNoAxeViolations(screen.container, { rules: { 'color-contrast': { enabled: false } } })
  })
})
