// Advisory visual regression for the overlay components (plan gate 10, D4). Run it only through
// `bash scripts/visual.sh`, which needs a browser from the pinned Playwright image; never part of the required run.
import { page } from 'vitest/browser'
import { afterEach, beforeEach, describe, expect, test } from 'vitest'
import { cleanup, render } from 'vitest-browser-vue'
import { defineComponent, h, onMounted, type VNodeChild } from 'vue'
import {
  TAccordion,
  TButton,
  TCarousel,
  TCollapse,
  TModal,
  TNavOverflow,
  TPopover,
  TSegmentedControl,
  TTabs,
  TToast,
  TToastHost,
  TTooltip,
  useToast,
  type TAccordionItem,
  type TCarouselSlide,
  type TNavOverflowItem,
  type TSegmentedOption,
  type TTabsItem,
} from '../../src/index'

const accordionItems: TAccordionItem[] = [
  { value: 'shipping', title: 'When does my order ship?' },
  { value: 'returns', title: 'How do I return an item?' },
  { value: 'warranty', title: 'Is there a warranty?', disabled: true },
]
const tabItems: TTabsItem[] = [
  { value: 'home', label: 'Home' },
  { value: 'profile', label: 'Profile' },
  { value: 'billing', label: 'Billing', disabled: true },
]
const periods: TSegmentedOption[] = [
  { value: 'daily', label: 'Daily' },
  { value: 'weekly', label: 'Weekly' },
  { value: 'monthly', label: 'Monthly' },
]
const sections: TNavOverflowItem[] = [
  { value: 'overview', label: 'Overview', href: '#overview' },
  { value: 'activity', label: 'Activity', href: '#activity' },
  { value: 'members', label: 'Members', href: '#members' },
  { value: 'billing', label: 'Billing', href: '#billing', disabled: true },
  { value: 'settings', label: 'Settings', href: '#settings' },
]
// Flat colour slides: no image download, so nothing but the component can change the pixels.
function swatch(fill: string): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="640" height="240"><rect width="640" height="240" fill="${fill}"/></svg>`
  return `data:image/svg+xml,${encodeURIComponent(svg)}`
}
const slides: TCarouselSlide[] = [
  { src: swatch('#206bc4'), alt: 'A blue slide', title: 'First', caption: 'The first slide' },
  { src: swatch('#2fb344'), alt: 'A green slide' },
  { src: swatch('#d63939'), alt: 'A red slide' },
]

const scene = (width: number, children: VNodeChild) =>
  h('div', { 'data-testid': 'scene', style: `width: ${String(width)}px; padding: 24px` }, [children])
const roomy = (children: VNodeChild) =>
  h(
    'div',
    {
      'data-testid': 'scene',
      style: 'width: 360px; padding: 96px 24px; display: flex; justify-content: center',
    },
    [children],
  )

async function shown(selector: string) {
  await expect.poll(() => document.querySelector(`${selector}.show`), { timeout: 2000 }).not.toBeNull()
}
const sceneShot = (name: string) => expect.element(page.getByTestId('scene')).toMatchScreenshot(name)

describe.each(['light', 'dark'])('%s overlays look as they did', (theme) => {
  beforeEach(() => {
    document.documentElement.setAttribute('data-bs-theme', theme)
  })
  afterEach(() => {
    cleanup()
    document.documentElement.removeAttribute('data-bs-theme')
  })

  test('tooltip', async () => {
    await render({
      setup: () => () =>
        roomy(
          h(
            TTooltip,
            { open: true, text: 'Saves the draft' },
            { trigger: () => h(TButton, null, () => 'Save') },
          ),
        ),
    })
    await shown('.tooltip')
    await sceneShot(`tooltip-${theme}`)
  })

  test('popover', async () => {
    await render({
      setup: () => () =>
        roomy(
          h(
            TPopover,
            { open: true, placement: 'bottom', title: 'Shipping', content: 'Orders leave within two days.' },
            { trigger: () => h(TButton, null, () => 'Shipping details') },
          ),
        ),
    })
    await shown('.popover')
    await sceneShot(`popover-${theme}`)
  })

  test('collapse', async () => {
    await render({
      setup: () => () =>
        scene(
          360,
          h(
            TCollapse,
            { modelValue: true },
            {
              trigger: () => h(TButton, null, () => 'Hide details'),
              default: () =>
                h('div', { class: 'card card-body' }, 'The shipment leaves within two working days.'),
            },
          ),
        ),
    })
    await sceneShot(`collapse-${theme}`)
  })

  test('accordion', async () => {
    await render({
      setup: () => () =>
        scene(
          480,
          h(
            TAccordion,
            { modelValue: 'shipping', items: accordionItems },
            { panel: () => h('p', 'Within two working days.') },
          ),
        ),
    })
    await sceneShot(`accordion-${theme}`)
  })

  test('tabs', async () => {
    await render({
      setup: () => () =>
        scene(
          480,
          h(
            TTabs,
            { modelValue: 'home', items: tabItems, card: true },
            { panel: ({ item }: { item: TTabsItem }) => h('p', `${item.label} panel`) },
          ),
        ),
    })
    await sceneShot(`tabs-${theme}`)
  })

  test('segmented control', async () => {
    await render({
      setup: () => () =>
        scene(360, h(TSegmentedControl, { modelValue: 'weekly', options: periods, label: 'Period' })),
    })
    await sceneShot(`segmented-control-${theme}`)
  })

  test('nav overflow', async () => {
    await render({
      setup: () => () =>
        scene(320, h(TNavOverflow, { modelValue: 'overview', items: sections, label: 'Project sections' })),
    })
    await sceneShot(`nav-overflow-${theme}`)
  })

  test('toast', async () => {
    await render({
      setup: () => () =>
        scene(
          400,
          h(TToast, {
            open: true,
            autohide: false,
            title: 'Drafts',
            meta: 'just now',
            message: 'Saved 3 drafts.',
            color: 'success',
          }),
        ),
    })
    await shown('.toast')
    await sceneShot(`toast-${theme}`)
  })

  // The host's fixed corner, its container and two stacked toasts, as useToast shows them.
  test('toast host', async () => {
    const Caller = defineComponent(() => {
      const toast = useToast()
      onMounted(() => {
        toast.show({ title: 'Drafts', meta: 'just now', message: 'Saved 3 drafts.', autohide: false })
        toast.show({ message: 'Upload failed.', color: 'danger', intent: 'alert', autohide: false })
      })
      return () => null
    })
    await render({ setup: () => () => h(TToastHost, null, () => h(Caller)) })
    await expect.poll(() => document.querySelectorAll('.toast-container .toast.show').length).toBe(2)
    await expect.element(page.getByRole('region')).toMatchScreenshot(`toast-host-${theme}`)
  })

  test('carousel', async () => {
    await render({
      setup: () => () => scene(480, h(TCarousel, { modelValue: 0, slides, label: 'Swatches' })),
    })
    await sceneShot(`carousel-${theme}`)
  })

  // useModal opens this same TModal markup from code, so one modal shot covers both.
  test('modal', async () => {
    await render({
      setup: () => () =>
        h(
          TModal,
          { open: true, title: 'Settings' },
          {
            default: () => h('p', 'Choose your display preferences.'),
            footer: () => h('button', { type: 'button', class: 'btn' }, 'Done'),
          },
        ),
    })
    await shown('.modal')
    await expect.element(page.getByRole('dialog')).toMatchScreenshot(`modal-${theme}`)
  })
})
