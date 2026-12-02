import { page, userEvent } from 'vitest/browser'
import { afterEach, beforeEach, describe, expect, test } from 'vitest'
import { cleanup, render } from 'vitest-browser-vue'
import { h } from 'vue'
import {
  TButton,
  TConfigProvider,
  TPage,
  TPageHeader,
  type PageContainer,
  type PageLayout,
} from '../src/index'
import { expectNoAxeViolations } from './support/axe'
import { expectClassContract } from './support/class-contract'

function element(root: Element, selector: string): HTMLElement {
  const found = root.querySelector<HTMLElement>(selector)
  if (!found) throw new Error(`Missing ${selector}`)
  return found
}

const slots = {
  sidebar: () => h('aside', { class: 'navbar navbar-vertical', 'aria-label': 'Sections' }, 'Sidebar'),
  navbar: () => h('header', { class: 'navbar' }, 'Navbar'),
  header: () => h(TPageHeader, { title: 'Invoices', level: 1 }),
  default: () => h('div', { class: 'card' }, h('div', { class: 'card-body' }, 'Content')),
  footer: () => h('nav', { 'aria-label': 'Footer' }, 'Footer links'),
}
const centeredSlots = { header: slots.header, default: slots.default, footer: slots.footer }

describe.each(['light', 'dark'])('%s page', (theme) => {
  beforeEach(() => {
    document.documentElement.setAttribute('data-bs-theme', theme)
  })
  afterEach(() => {
    cleanup()
    document.documentElement.removeAttribute('data-bs-theme')
  })

  test('markup follows Tabler page shell, places each slot and omits absent ones', async () => {
    const props: InstanceType<typeof TPage>['$props'] & { id: string } = { id: 'shell' }
    const screen = await render(TPage, { props, slots })
    const root = screen.container
    expect([...root.children].map((child) => child.className)).toEqual([
      'visually-hidden-focusable skip-link',
      'page',
    ])
    const shell = element(root, '.page')
    expect(shell.id).toBe('shell')
    expect([...shell.children].map((child) => child.className)).toEqual([
      'navbar navbar-vertical',
      'navbar',
      'page-wrapper',
    ])
    const wrapper = element(shell, '.page-wrapper')
    expect([...wrapper.children].map((child) => child.tagName)).toEqual(['DIV', 'MAIN', 'FOOTER'])
    expect(wrapper.firstElementChild?.className).toBe('page-header')
    const main = element(wrapper, 'main')
    expect(main.className).toBe('page-body')
    expect(main.getAttribute('tabindex')).toBe('-1')
    expect(main.id).not.toBe('')
    expect(element(root, '.skip-link').getAttribute('href')).toBe(`#${main.id}`)
    expect(element(main, ':scope > .container-xl > .card').textContent).toBe('Content')
    const footer = element(wrapper, 'footer')
    expect(footer.className).toBe('footer footer-transparent d-print-none')
    expect(element(footer, ':scope > .container-xl > nav').textContent).toBe('Footer links')

    await screen.rerender({ container: 'fluid' })
    expect(main.firstElementChild?.className).toBe('container-fluid')
    expect(footer.firstElementChild?.className).toBe('container-fluid')
    await screen.rerender({ container: false })
    expect(main.firstElementChild?.className).toBe('card')
    expect(footer.firstElementChild?.tagName).toBe('NAV')
    for (const key of ['unknown', 'constructor', '__proto__', 'toString']) {
      await screen.rerender({ container: key as PageContainer })
      expect(main.firstElementChild?.className).toBe('container-xl')
    }

    const plain = await render(TPage, { slots: { default: () => 'Content' } })
    const plainShell = element(plain.container, '.page')
    expect([...plainShell.children].map((child) => child.className)).toEqual(['page-wrapper'])
    expect([...element(plainShell, '.page-wrapper').children].map((child) => child.tagName)).toEqual(['MAIN'])
    expect(plain.container.querySelector('footer')).toBeNull()
  })

  test('two pages give their main landmarks distinct ids', async () => {
    const screen = await render({
      render: () => h('div', [h(TPage, null, () => 'One'), h(TPage, null, () => 'Two')]),
    })
    const ids = [...screen.container.querySelectorAll('main')].map((main) => main.id)
    expect(ids).toHaveLength(2)
    expect(new Set(ids).size).toBe(2)
    const links = [...screen.container.querySelectorAll('.skip-link')].map((link) =>
      link.getAttribute('href'),
    )
    expect(links).toEqual(ids.map((id) => `#${id}`))
  })

  test('the skip link is the first stop, reads the locale and moves focus to the main content', async () => {
    const screen = await render({
      render: () =>
        h('div', [
          h('button', { type: 'button' }, 'Before'),
          h(TPage, null, {
            navbar: () => h('header', { class: 'navbar' }, h('a', { href: '#nav' }, 'Navigation link')),
            default: () => h(TButton, null, () => 'Inside'),
          }),
        ]),
    })
    const skip = screen.getByRole('link', { name: 'Skip to main content' })
    expect(skip.element().classList.contains('visually-hidden-focusable')).toBe(true)
    expect(skip.element().getBoundingClientRect().width).toBeLessThanOrEqual(1)
    screen.getByRole('button', { name: 'Before' }).element().focus()
    await userEvent.tab()
    await expect.element(skip).toHaveFocus()
    expect(skip.element().getBoundingClientRect().width).toBeGreaterThan(1)
    const hash = window.location.hash
    await userEvent.keyboard('{Enter}')
    const main = element(screen.container, 'main')
    expect(document.activeElement).toBe(main)
    expect(window.location.hash).toBe(hash)
    await userEvent.tab()
    await expect.element(screen.getByRole('button', { name: 'Inside' })).toHaveFocus()

    skip.element().focus()
    await skip.click()
    expect(document.activeElement).toBe(main)

    const configured = await render(TConfigProvider, {
      props: { locale: { skipToContent: 'Jump to content' } },
      slots: { default: () => h(TPage, null, () => 'Content') },
    })
    expect(element(configured.container, '.skip-link').textContent).toBe('Jump to content')
  })

  test('centered pages drop the wrapper and centre the main content', async () => {
    const props: InstanceType<typeof TPage>['$props'] & { style: string } = {
      centered: true,
      style: 'height: 600px',
    }
    const screen = await render(TPage, { props, slots: centeredSlots })
    const shell = element(screen.container, '.page')
    expect(shell.className).toBe('page page-center')
    expect(screen.container.querySelector('.page-wrapper')).toBeNull()
    expect(screen.container.querySelector('.page-body')).toBeNull()
    const main = element(shell, ':scope > main')
    expect(main.className).toBe('container-xl py-4')
    expect(element(screen.container, '.skip-link').getAttribute('href')).toBe(`#${main.id}`)
    expect([...main.children].map((child) => child.tagName)).toEqual(['DIV', 'DIV', 'FOOTER'])
    expect(main.firstElementChild?.className).toBe('page-header')
    const footer = element(main, ':scope > footer')
    expect(footer.className).toBe('footer footer-transparent d-print-none')
    expect(footer.firstElementChild?.tagName).toBe('NAV')
    const frame = shell.getBoundingClientRect()
    const box = main.getBoundingClientRect()
    expect(Math.abs(box.top - frame.top - (frame.bottom - box.bottom))).toBeLessThanOrEqual(1)
    expect(box.top - frame.top).toBeGreaterThan(0)
    await screen.rerender({ container: false })
    expect(main.className).toBe('py-4')

    const withBars = await render(TPage, { props: { centered: true }, slots })
    expect(withBars.container.querySelector('.navbar')).toBeNull()
    expect([...element(withBars.container, '.page').children].map((child) => child.tagName)).toEqual(['MAIN'])
  })

  test('layout variants wrap the page in their Tabler class and take effect', async () => {
    const previous = { width: window.innerWidth, height: window.innerHeight }
    try {
      await page.viewport(1280, 800)
      const plain = await render(TPage, { slots: { default: () => 'Content' } })
      const plainContainer = element(plain.container, '.container-xl')
      expect(getComputedStyle(plainContainer).maxWidth).not.toBe('100%')
      expect(element(plain.container, '.page').parentElement).toBe(plain.container)
      await plain.unmount()

      const props: InstanceType<typeof TPage>['$props'] & { id: string } = { layout: 'fluid', id: 'shell' }
      const screen = await render(TPage, {
        props,
        slots: { default: () => 'Content', footer: () => 'Footer links' },
      })
      const wrapper = screen.container.firstElementChild as HTMLElement
      // The wrapper fills the viewport, the page fills the wrapper, and the footer sits at the page's bottom edge.
      const fills = (frame: HTMLElement, cap: number) => {
        const shell = element(frame, '.page')
        const style = getComputedStyle(frame)
        const inner = {
          left: frame.getBoundingClientRect().left + parseFloat(style.paddingLeft),
          right: frame.getBoundingClientRect().right - parseFloat(style.paddingRight),
          bottom: frame.getBoundingClientRect().bottom - parseFloat(style.paddingBottom),
        }
        expect(frame.getBoundingClientRect().height).toBeGreaterThanOrEqual(window.innerHeight - 1)
        expect(Math.abs(shell.getBoundingClientRect().bottom - inner.bottom)).toBeLessThanOrEqual(1)
        expect(
          Math.abs(
            element(shell, 'footer').getBoundingClientRect().bottom -
              (shell.getBoundingClientRect().bottom - parseFloat(getComputedStyle(shell).borderBottomWidth)),
          ),
        ).toBeLessThanOrEqual(1)
        return { shell: shell.getBoundingClientRect(), width: Math.min(cap, inner.right - inner.left) }
      }
      const fluidBox = fills(wrapper, Infinity)
      expect(Math.abs(fluidBox.shell.width - fluidBox.width)).toBeLessThanOrEqual(1)
      await page.viewport(1600, 800)
      const fluidWide = fills(wrapper, Infinity)
      expect(fluidWide.width).toBeGreaterThan(1320)
      expect(Math.abs(fluidWide.shell.width - fluidWide.width)).toBeLessThanOrEqual(1)
      await page.viewport(1280, 800)
      expect(wrapper.className).toBe('layout-fluid d-flex flex-column min-vh-100')
      expect(element(wrapper, '.page').className).toBe('page flex-fill w-100')
      expect([...wrapper.children].map((child) => child.className)).toEqual([
        'visually-hidden-focusable skip-link',
        'page flex-fill w-100',
      ])
      expect(element(wrapper, '.page').id).toBe('shell')
      expect(wrapper.hasAttribute('id')).toBe(false)
      expect(getComputedStyle(element(wrapper, '.container-xl')).maxWidth).toBe('100%')

      await screen.rerender({ layout: 'boxed' })
      const boxed = screen.container.firstElementChild as HTMLElement
      expect(boxed.className).toBe('layout-boxed d-flex flex-column min-vh-100')
      const boxedPage = element(boxed, '.page')
      expect(getComputedStyle(boxedPage).maxWidth).toBe('1320px')
      const boxedBox = fills(boxed, 1320)
      expect(Math.abs(boxedBox.shell.width - boxedBox.width)).toBeLessThanOrEqual(1)
      await page.viewport(1600, 800)
      const wide = fills(boxed, 1320)
      expect(wide.width).toBe(1320)
      expect(Math.abs(wide.shell.width - 1320)).toBeLessThanOrEqual(1)
      await page.viewport(1280, 800)
      await screen.rerender({ layout: 'fluid' })
      expect(screen.container.firstElementChild).toBe(boxed)

      for (const key of ['unknown', 'constructor', '__proto__', 'toString']) {
        await screen.rerender({ layout: key as PageLayout })
        expect(screen.container.firstElementChild?.className).toBe('visually-hidden-focusable skip-link')
        expect(element(screen.container, '.page').parentElement).toBe(screen.container)
      }
    } finally {
      await page.viewport(previous.width, previous.height)
    }
  })

  test('every slot passes axe and the class contract', async () => {
    const variants: InstanceType<typeof TPage>['$props'][] = [
      {},
      { centered: true },
      { layout: 'fluid' },
      { layout: 'boxed' },
    ]
    for (const props of variants) {
      const screen = await render(TPage, {
        props,
        slots: props.centered ? centeredSlots : slots,
      })
      expect(screen.container.querySelectorAll('main')).toHaveLength(1)
      expectClassContract(screen.container)
      // Upstream Tabler's palette is outside this behaviour sweep; theme work owns contrast.
      await expectNoAxeViolations(screen.container, { rules: { 'color-contrast': { enabled: false } } })
      await screen.unmount()
    }
  })
})
