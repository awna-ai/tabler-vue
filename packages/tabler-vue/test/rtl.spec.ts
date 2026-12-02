// RTL smoke test over the overlay components: Tabler's RTL stylesheet on an `<html dir="rtl">` page, each component
// under `TConfigProvider dir="rtl"`, in light and dark. It checks where things land, which way rows flow, and that
// arrow keys follow the reading direction.
import { userEvent } from 'vitest/browser'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, test } from 'vitest'
import { cleanup, render } from 'vitest-browser-vue'
import { defineComponent, h, onMounted, type Component, type VNodeChild } from 'vue'
import {
  TAccordion,
  TButton,
  TCarousel,
  TCollapse,
  TConfigProvider,
  TModalHost,
  TNavOverflow,
  TPopover,
  TSegmentedControl,
  TTabs,
  TToast,
  TToastHost,
  TTooltip,
  useModal,
  useToast,
  type TAccordionItem,
  type TCarouselSlide,
  type TNavOverflowItem,
  type TSegmentedOption,
  type TTabsItem,
} from '../src/index'
import { expectNoAxeViolations } from './support/axe'

const ltrStylesheets = () =>
  [...document.querySelectorAll('style')].filter((element) =>
    /\/dist\/css\/tabler\.min\.css$/.test(element.getAttribute('data-vite-dev-id') ?? ''),
  )
const removed: { element: HTMLStyleElement; parent: Node; next: Node | null }[] = []

beforeAll(async () => {
  for (const element of ltrStylesheets()) {
    const parent = element.parentNode
    if (!parent) continue
    removed.push({ element, parent, next: element.nextSibling })
    element.remove()
  }
  if (removed.length === 0)
    throw new Error('No left-to-right Tabler stylesheet found to swap for the RTL one')
  // The `min` leg's alias maps this to 1.6.0's RTL stylesheet.
  await import('@tabler/core/dist/css/tabler.rtl.min.css')
  document.documentElement.setAttribute('dir', 'rtl')
})
afterAll(() => {
  document.documentElement.removeAttribute('dir')
  for (const { element, parent, next } of removed) parent.insertBefore(element, next)
})

function element(selector: string, root: ParentNode = document): HTMLElement {
  const found = root.querySelector(selector)
  if (!(found instanceof HTMLElement)) throw new Error(`Missing element: ${selector}`)
  return found
}
// The whole page is checked, so `region` is off; colour contrast is Tabler's own palette, unchanged by the mirrored
// stylesheet and covered per component in the left-to-right specs.
const rtlAxe = { rules: { region: { enabled: false }, 'color-contrast': { enabled: false } } }
const box = (selector: string, root: ParentNode = document) => element(selector, root).getBoundingClientRect()
const rtl = (child: () => VNodeChild) => h(TConfigProvider, { dir: 'rtl' }, child)
const roomy = (child: VNodeChild) =>
  h('div', { style: 'padding: 160px; display: flex; justify-content: center' }, [child])
async function shown(selector: string) {
  await expect.poll(() => document.querySelector(`${selector}.show`), { timeout: 2000 }).not.toBeNull()
}
// The right-most box comes first in a right-to-left row.
function flowsRightToLeft(items: HTMLElement[]) {
  expect(items.length).toBeGreaterThan(1)
  const rights = items.map((item) => item.getBoundingClientRect().right)
  for (let index = 1; index < rights.length; index += 1) {
    expect(rights[index]).toBeLessThan(rights[index - 1] ?? Number.NaN)
  }
}
const active = (selector: string) => document.activeElement?.closest(selector)?.textContent.trim()

const tabItems: TTabsItem[] = [
  { value: 'home', label: 'Home' },
  { value: 'profile', label: 'Profile' },
  { value: 'billing', label: 'Billing' },
]
const periods: TSegmentedOption[] = [
  { value: 'daily', label: 'Daily' },
  { value: 'weekly', label: 'Weekly' },
  { value: 'monthly', label: 'Monthly' },
]
const accordionItems: TAccordionItem[] = [
  { value: 'shipping', title: 'When does my order ship?' },
  { value: 'returns', title: 'How do I return an item?' },
]
const sections: TNavOverflowItem[] = ['Overview', 'Activity', 'Members', 'Billing', 'Settings'].map(
  (label) => ({
    value: label.toLowerCase(),
    label,
    href: `#${label.toLowerCase()}`,
  }),
)
const swatch = (fill: string) =>
  `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="320" height="120"><rect width="320" height="120" fill="${fill}"/></svg>`)}`
const slides: TCarouselSlide[] = [
  { src: swatch('#206bc4'), alt: 'First slide' },
  { src: swatch('#2fb344'), alt: 'Second slide' },
  { src: swatch('#d63939'), alt: 'Third slide' },
]

describe.each(['light', 'dark'])('%s, right to left', (theme) => {
  beforeEach(() => {
    document.documentElement.setAttribute('data-bs-theme', theme)
  })
  afterEach(() => {
    cleanup()
    document.documentElement.removeAttribute('data-bs-theme')
  })

  test("the page uses Tabler's RTL stylesheet", async () => {
    const screen = await render({ setup: () => () => h('p', { class: 'text-end' }, 'x') })
    // `.text-end` is physical: `text-align: right` in the left-to-right stylesheet, `left` only in the RTL one.
    expect(getComputedStyle(element('.text-end', screen.container)).textAlign).toBe('left')
  })

  // Placements are physical: `right` is to the right on either page, with the arrow on the side facing the trigger.
  test.each([
    ['tooltip', 'right'],
    ['tooltip', 'left'],
    ['popover', 'right'],
    ['popover', 'left'],
  ] as const)('a %s placed %s sits on that side, arrow toward the trigger', async (kind, side) => {
    const trigger = () => h(TButton, null, () => 'Save')
    await render({
      setup: () => () =>
        rtl(() =>
          roomy(
            kind === 'tooltip'
              ? h(TTooltip, { open: true, placement: side, text: 'Saves the draft' }, { trigger })
              : h(
                  TPopover,
                  { open: true, placement: side, title: 'Saving', content: 'Saves the draft.' },
                  { trigger },
                ),
          ),
        ),
    })
    await shown(`.${kind}`)
    await expect
      .poll(() => {
        const floating = box(`.${kind}`)
        const button = box('.btn')
        const arrow = box(`.${kind}-arrow`)
        const arrowCentre = arrow.left + arrow.width / 2
        return side === 'right'
          ? floating.left >= button.right && arrowCentre < floating.left + floating.width / 2
          : floating.right <= button.left && arrowCentre > floating.left + floating.width / 2
      })
      .toBe(true)
    await expectNoAxeViolations(document.body, rtlAxe)
  })

  test('tabs flow right to left and the arrow keys follow', async () => {
    await render({ setup: () => () => rtl(() => h(TTabs, { modelValue: 'home', items: tabItems })) })
    flowsRightToLeft([...document.querySelectorAll<HTMLElement>('[role="tab"]')])
    element('[role="tab"][aria-selected="true"]').focus()
    await userEvent.keyboard('{ArrowLeft}')
    expect(active('[role="tab"]')).toBe('Profile')
    await userEvent.keyboard('{ArrowRight}')
    expect(active('[role="tab"]')).toBe('Home')
    await expectNoAxeViolations(document.body, rtlAxe)
  })

  test('a segmented control flows right to left and the arrow keys follow', async () => {
    await render({
      setup: () => () =>
        rtl(() => h(TSegmentedControl, { modelValue: 'daily', options: periods, label: 'Period' })),
    })
    flowsRightToLeft([...document.querySelectorAll<HTMLElement>('[role="radio"]')])
    element('[role="radio"][aria-checked="true"]').focus()
    await userEvent.keyboard('{ArrowLeft}')
    expect(active('[role="radio"]')).toBe('Weekly')
    await expect.poll(() => element('[role="radio"][aria-checked="true"]').textContent.trim()).toBe('Weekly')
    await userEvent.keyboard('{ArrowRight}')
    expect(active('[role="radio"]')).toBe('Daily')
    await expectNoAxeViolations(document.body, rtlAxe)
  })

  test('nav overflow keeps its menu toggle at the end, on the left', async () => {
    await render({
      setup: () => () =>
        rtl(() =>
          h('div', { style: 'width: 320px' }, [
            h(TNavOverflow, { modelValue: 'overview', items: sections, label: 'Project sections' }),
          ]),
        ),
    })
    const links = [...document.querySelectorAll<HTMLElement>('nav .nav-item > .nav-link')].filter(
      (link) => link.offsetParent !== null,
    )
    flowsRightToLeft(links)
    const last = links.at(-1)
    if (!last) throw new Error('No visible links')
    expect(last.textContent).toContain('More')
    await expectNoAxeViolations(document.body, rtlAxe)
  })

  test('the carousel puts next on the left and ArrowLeft moves to it', async () => {
    const screen = await render({
      setup: () => () =>
        rtl(() => h('div', { style: 'width: 320px' }, [h(TCarousel, { slides, label: 'Swatches' })])),
    })
    const root = element('.carousel', screen.container)
    expect(box('.carousel-control-next', root).left).toBeLessThan(box('.carousel-control-prev', root).left)
    element('.carousel-control-prev', root).focus()
    await userEvent.keyboard('{ArrowLeft}')
    await expect
      .poll(() => element('.carousel-item.active img', root).getAttribute('alt'))
      .toBe('Second slide')
    await userEvent.keyboard('{ArrowRight}')
    await expect
      .poll(() => element('.carousel-item.active img', root).getAttribute('alt'))
      .toBe('First slide')
    await expectNoAxeViolations(document.body, rtlAxe)
  })

  test('accordion and collapse read from the right and toggle from the keyboard', async () => {
    await render({
      setup: () => () =>
        rtl(() =>
          h('div', { style: 'width: 480px' }, [
            h(TAccordion, { items: accordionItems }, { panel: () => h('p', 'Within two working days.') }),
            h(
              TCollapse,
              {},
              {
                trigger: () => h(TButton, null, () => 'Details'),
                default: () => h('div', { class: 'card card-body' }, 'Leaves within two days.'),
              },
            ),
          ]),
        ),
    })
    const header = element('.accordion-button')
    const range = document.createRange()
    range.selectNodeContents(header)
    const text = range.getBoundingClientRect()
    const button = header.getBoundingClientRect()
    // The title starts at the right edge; the chevron takes the left.
    expect(button.right - text.right).toBeLessThan(button.width / 4)
    header.focus()
    await userEvent.keyboard('{Enter}')
    await expect.poll(() => header.getAttribute('aria-expanded')).toBe('true')
    element('.btn:not(.accordion-button)').focus()
    await userEvent.keyboard('{Enter}')
    await expect.poll(() => document.querySelector('.collapse.show, .collapsing')).not.toBeNull()
    await expectNoAxeViolations(document.body, rtlAxe)
  })

  test("the toast host's end corner is on the left", async () => {
    const Caller = defineComponent(() => {
      const toast = useToast()
      onMounted(() => {
        toast.show({ message: 'Saved 3 drafts.', autohide: false })
      })
      return () => null
    })
    await render({ setup: () => () => rtl(() => h(TToastHost, null, () => h(Caller))) })
    await shown('.toast')
    const container = box('.toast-container')
    expect(container.left).toBeCloseTo(0, 0)
    // Left to right it would be flush with the right edge instead.
    expect(window.innerWidth - container.right).toBeGreaterThan(1)
    // The close button sits at the header's end, on the left.
    await render({
      setup: () => () =>
        rtl(() => h(TToast, { open: true, autohide: false, title: 'Drafts', message: 'Saved.' })),
    })
    const toasts = [...document.querySelectorAll<HTMLElement>('.toast')]
    const single = toasts.at(-1)
    if (!single) throw new Error('Missing toast')
    expect(box('.btn-close', single).left).toBeLessThan(
      box('.toast-header strong, .toast-header .me-auto', single).left,
    )
    await expectNoAxeViolations(document.body, rtlAxe)
  })

  test('a modal from useModal puts its close button on the left', async () => {
    const Body: Component = { render: () => h('p', 'Choose your display preferences.') }
    const Caller = defineComponent(() => {
      const modal = useModal()
      onMounted(() => {
        void modal.open(Body, { title: 'Settings' }).result
      })
      return () => null
    })
    await render({ setup: () => () => rtl(() => h(TModalHost, null, () => h(Caller))) })
    await shown('.modal')
    const dialog = element('.modal.show')
    expect(box('.btn-close', dialog).left).toBeLessThan(box('.modal-title', dialog).left)
    await expectNoAxeViolations(document.body, rtlAxe)
  })
})
