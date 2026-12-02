import { userEvent } from 'vitest/browser'
import { afterEach, beforeEach, describe, expect, test } from 'vitest'
import { cleanup, render } from 'vitest-browser-vue'
import { defineComponent, h, nextTick, ref } from 'vue'
import { TDropdown, TDropdownItem, TModal, TPopover, TTooltip, type PopoverPlacement } from '../src/index'
import { expectNoAxeViolations } from './support/axe'
import { expectClassContract } from './support/class-contract'

const sides = ['top', 'bottom', 'left', 'right'] as const
const sideClass = {
  top: 'bs-popover-top',
  bottom: 'bs-popover-bottom',
  left: 'bs-popover-start',
  right: 'bs-popover-end',
} as const

function element(selector: string): HTMLElement {
  const found = document.querySelector(selector)
  if (!(found instanceof HTMLElement)) throw new Error(`Missing element: ${selector}`)
  return found
}
const popover = () => document.querySelector<HTMLElement>('.popover')
const trigger = () => element('button.btn')
function centre(box: DOMRect, axis: 'x' | 'y'): number {
  return axis === 'x' ? box.left + box.width / 2 : box.top + box.height / 2
}
function near(actual: number, expected: number) {
  expect(Math.abs(actual - expected)).toBeLessThanOrEqual(1)
}
const roomy = 'padding: 200px; display: flex; justify-content: center'
const button = () => h('button', { type: 'button', class: 'btn' }, 'Details')

// A trigger that swaps its root element inside its own render, so the popover itself does not re-render.
const tag = ref<'button' | 'a'>('button')
const SwappingTrigger = defineComponent({
  setup:
    (_, { attrs }) =>
    () =>
      tag.value === 'button'
        ? h('button', { ...attrs, type: 'button', class: 'btn' }, 'Details')
        : h('a', { ...attrs, href: '#details', class: 'btn' }, 'Details'),
})

async function shown() {
  await expect.poll(() => document.querySelector('.popover.show')).not.toBeNull()
}
async function gone() {
  await expect.poll(() => popover(), { timeout: 1000 }).toBeNull()
}

describe.each(['light', 'dark'])('%s popover', (theme) => {
  beforeEach(() => {
    document.documentElement.setAttribute('data-bs-theme', theme)
  })
  afterEach(() => {
    cleanup()
    document.documentElement.removeAttribute('data-bs-theme')
  })

  test.each(sides)('places the arrow on %s, 8px off the trigger, inside the class contract', async (side) => {
    await render({
      setup: () => () =>
        h('div', { style: roomy }, [
          h(
            TPopover,
            { open: true, placement: side, title: 'Shipping', content: 'Two days.' },
            { trigger: button },
          ),
        ]),
    })
    await shown()
    await expect
      .poll(() => {
        const pop = element('.popover')
        const box = pop.getBoundingClientRect()
        const reference = trigger().getBoundingClientRect()
        expect([...pop.classList].filter((name) => name.startsWith('bs-popover-'))).toEqual([sideClass[side]])
        const gap = {
          top: reference.top - box.bottom,
          bottom: box.top - reference.bottom,
          left: reference.left - box.right,
          right: box.left - reference.right,
        }
        near(gap[side], 8)
        const axis = side === 'top' || side === 'bottom' ? 'x' : 'y'
        near(centre(element('.popover-arrow').getBoundingClientRect(), axis), centre(reference, axis))
        expect(element('.popover-header').tagName).toBe('H3')
        expect(element('.popover-header').textContent).toBe('Shipping')
        expect(element('.popover-body').textContent).toBe('Two days.')
        expectClassContract(document.body)
        return true
      })
      .toBe(true)
  })

  test('opens to the right by default, and an unknown placement falls back to it', async () => {
    const invalidPlacement: PopoverPlacement = 'middle' as PopoverPlacement
    await render({
      setup: () => () =>
        h('div', { style: roomy }, [
          h(TPopover, { open: true, label: 'Shipping' }, { trigger: button, default: () => 'Body' }),
          h(
            TPopover,
            { open: true, label: 'Other', placement: invalidPlacement },
            {
              trigger: () => h('button', { type: 'button', class: 'other' }, 'Other'),
              default: () => 'Body',
            },
          ),
        ]),
    })
    await expect.poll(() => document.querySelectorAll('.popover.bs-popover-end').length).toBe(2)
  })

  test('a press opens and closes it, and the trigger says so', async () => {
    await render(TPopover, {
      props: { title: 'Shipping', label: 'Shipping details', content: 'Two days.' },
      slots: { trigger: button },
    })
    expect(popover()).toBeNull()
    expect(trigger().getAttribute('aria-expanded')).toBe('false')
    expect(trigger().getAttribute('aria-haspopup')).toBe('dialog')
    expect(trigger().hasAttribute('aria-controls')).toBe(false)
    await userEvent.click(trigger())
    await shown()
    const pop = element('.popover')
    expect(trigger().getAttribute('aria-expanded')).toBe('true')
    expect(trigger().getAttribute('aria-controls')).toBe(pop.id)
    expect(pop.getAttribute('role')).toBe('dialog')
    expect(document.getElementById(pop.getAttribute('aria-labelledby') ?? '')).toBe(
      element('.popover-header'),
    )
    expect(pop.hasAttribute('aria-label')).toBe(false)
    await userEvent.click(trigger())
    await gone()
    expect(trigger().getAttribute('aria-expanded')).toBe('false')
    expect(trigger().hasAttribute('aria-controls')).toBe(false)
  })

  test('without a title it is named by its label and has no header', async () => {
    await render(TPopover, { props: { label: 'Shipping', open: true }, slots: { trigger: button } })
    await shown()
    expect(element('.popover').getAttribute('aria-label')).toBe('Shipping')
    expect(element('.popover').hasAttribute('aria-labelledby')).toBe(false)
    expect(document.querySelector('.popover-header')).toBeNull()
  })

  test('with no trigger slot it renders a button with its label', async () => {
    await render(TPopover, { props: { label: 'Shipping' }, attrs: { class: 'btn-primary' } })
    const fallback = element('button')
    expect([...fallback.classList].sort()).toEqual(['btn', 'btn-primary'])
    expect(fallback.getAttribute('type')).toBe('button')
    expect(fallback.textContent).toBe('Shipping')
    await userEvent.click(fallback)
    await shown()
  })

  test('opening moves focus into it, and Escape closes it back to the trigger', async () => {
    await render(TPopover, { props: { title: 'Shipping', content: 'Two days.' }, slots: { trigger: button } })
    await userEvent.click(trigger())
    await shown()
    expect(document.activeElement).toBe(element('.popover'))
    await userEvent.keyboard('{Escape}')
    await gone()
    expect(document.activeElement).toBe(trigger())
  })

  test('a press outside closes it and a press inside does not', async () => {
    await render({
      setup: () => () =>
        h('div', [
          h(TPopover, { title: 'Shipping', content: 'Two days.' }, { trigger: button }),
          h('p', { id: 'outside' }, 'Elsewhere'),
        ]),
    })
    await userEvent.click(trigger())
    await shown()
    await userEvent.click(element('.popover-body'))
    await new Promise((resolve) => setTimeout(resolve, 200))
    expect(document.querySelector('.popover.show')).not.toBeNull()
    await userEvent.click(element('#outside'))
    await gone()
  })

  test('Tab past its last control closes it onto the control after the trigger', async () => {
    await render({
      setup: () => () =>
        h('div', [
          h('a', { href: '#before' }, 'Before'),
          h(
            TPopover,
            { title: 'Shipping' },
            {
              trigger: button,
              default: () => [h('a', { href: '#first' }, 'First'), h('a', { href: '#last' }, 'Last')],
            },
          ),
          h('a', { href: '#after', id: 'after' }, 'After'),
        ]),
    })
    await userEvent.click(trigger())
    await shown()
    await userEvent.tab()
    expect(document.activeElement?.getAttribute('href')).toBe('#first')
    await userEvent.tab()
    expect(document.activeElement?.getAttribute('href')).toBe('#last')
    await userEvent.tab()
    await gone()
    expect(document.activeElement).toBe(element('#after'))
  })

  test('Shift+Tab from the popover itself closes it back to the trigger', async () => {
    await render(TPopover, { props: { title: 'Shipping', content: 'Two days.' }, slots: { trigger: button } })
    await userEvent.click(trigger())
    await shown()
    await userEvent.tab({ shift: true })
    await gone()
    expect(document.activeElement).toBe(trigger())
  })

  test('Shift+Tab from the popover itself, before its controls, closes it back to the trigger', async () => {
    await render({
      setup: () => () =>
        h('div', [
          h('a', { href: '#before', id: 'before' }, 'Before'),
          h(
            TPopover,
            { title: 'Shipping' },
            { trigger: button, default: () => h('a', { href: '#inside' }, 'Inside') },
          ),
        ]),
    })
    await userEvent.click(trigger())
    await shown()
    expect(document.activeElement).toBe(element('.popover'))
    await userEvent.tab({ shift: true })
    await gone()
    expect(document.activeElement).toBe(trigger())
  })

  test('Tab from a popover with no controls closes it onto the next control', async () => {
    await render({
      setup: () => () =>
        h('div', [
          h(TPopover, { title: 'Shipping', content: 'Two days.' }, { trigger: button }),
          h('a', { href: '#after', id: 'after' }, 'After'),
        ]),
    })
    await userEvent.click(trigger())
    await shown()
    await userEvent.tab()
    await gone()
    expect(document.activeElement).toBe(element('#after'))
  })

  test('the default slot gets close, which returns focus to the trigger', async () => {
    await render(TPopover, {
      props: { title: 'Shipping' },
      slots: {
        trigger: button,
        default: ({ close }: { close: () => void }) =>
          h('button', { type: 'button', class: 'done', onClick: close }, 'Done'),
      },
    })
    await userEvent.click(trigger())
    await shown()
    await userEvent.click(element('button.done'))
    await gone()
    expect(document.activeElement).toBe(trigger())
  })

  test('the title slot replaces the title text', async () => {
    await render(TPopover, {
      props: { title: 'Plain', open: true },
      slots: { trigger: button, title: () => h('em', 'Rich') },
    })
    await shown()
    expect(element('.popover-header').innerHTML).toBe('<em>Rich</em>')
  })

  test('v-model:open reports each change, and a parent closing it returns focus to the trigger', async () => {
    const updates: boolean[] = []
    const model = ref(false)
    await render({
      setup: () => () =>
        h(
          TPopover,
          {
            title: 'Shipping',
            content: 'Two days.',
            open: model.value,
            'onUpdate:open': (value: boolean) => {
              updates.push(value)
              model.value = value
            },
          },
          { trigger: button },
        ),
    })
    await userEvent.click(trigger())
    await shown()
    expect(updates).toEqual([true])
    expect(document.activeElement).toBe(element('.popover'))
    model.value = false
    await gone()
    expect(document.activeElement).toBe(trigger())
    expect(updates).toEqual([true])
  })

  test('Escape inside a dialog closes the popover first and the dialog next', async () => {
    const open = ref(true)
    await render({
      setup: () => () =>
        h(
          TModal,
          { open: open.value, title: 'Settings', 'onUpdate:open': (value: boolean) => (open.value = value) },
          () => h(TPopover, { title: 'Shipping', content: 'Two days.' }, { trigger: button }),
        ),
    })
    await userEvent.click(trigger())
    await shown()
    expect(element('.popover').parentElement?.closest('[role="dialog"]')).toBe(
      element('.modal-dialog[role="dialog"]'),
    )
    await userEvent.keyboard('{Escape}')
    await gone()
    await nextTick()
    expect(open.value).toBe(true)
    expect(document.activeElement).toBe(trigger())
    await userEvent.keyboard('{Escape}')
    await expect.poll(() => open.value).toBe(false)
  })

  test('an overlay inside it portals into the popover', async () => {
    await render({
      setup: () => () =>
        h('div', { style: roomy }, [
          h(
            TPopover,
            { open: true, title: 'Shipping' },
            {
              trigger: button,
              default: () =>
                h(
                  TTooltip,
                  { open: true, text: 'Inner' },
                  {
                    trigger: () => h('button', { type: 'button', class: 'inner' }, 'Why?'),
                  },
                ),
            },
          ),
        ]),
    })
    await expect.poll(() => document.querySelector('.tooltip.show')).not.toBeNull()
    expect(element('.tooltip').parentElement).toBe(element('.popover'))
  })

  test('Escape closes a tooltip open inside it first, and the popover next', async () => {
    await render({
      setup: () => () =>
        h('div', { style: roomy }, [
          h(
            TPopover,
            { title: 'Shipping' },
            {
              trigger: button,
              default: () =>
                h(
                  TTooltip,
                  { text: 'Inner' },
                  { trigger: () => h('button', { type: 'button', class: 'inner' }, 'Why?') },
                ),
            },
          ),
        ]),
    })
    await userEvent.click(trigger())
    await shown()
    await userEvent.hover(element('button.inner'))
    await expect.poll(() => document.querySelector('.tooltip.show')).not.toBeNull()
    await userEvent.keyboard('{Escape}')
    await expect.poll(() => document.querySelector('.tooltip'), { timeout: 1000 }).toBeNull()
    expect(document.querySelector('.popover.show')).not.toBeNull()
    await userEvent.keyboard('{Escape}')
    await gone()
  })

  test('Escape closes a menu open inside it first, and the popover next', async () => {
    await render({
      setup: () => () =>
        h('div', { style: roomy }, [
          h(
            TPopover,
            { title: 'Shipping' },
            {
              trigger: button,
              default: () => h(TDropdown, { label: 'Carrier' }, () => [h(TDropdownItem, null, () => 'Post')]),
            },
          ),
        ]),
    })
    await userEvent.click(trigger())
    await shown()
    await userEvent.click(element('.popover .dropdown-toggle'))
    await expect.poll(() => document.querySelector('.dropdown-menu')).not.toBeNull()
    expect(element('.popover').contains(element('.dropdown-menu'))).toBe(true)
    await userEvent.keyboard('{Escape}')
    await expect.poll(() => document.querySelector('.dropdown-menu.show'), { timeout: 1000 }).toBeNull()
    expect(document.querySelector('.popover.show')).not.toBeNull()
    await userEvent.keyboard('{Escape}')
    await gone()
  })

  test('a trigger that swaps its own root element while it is open keeps its state and still closes it', async () => {
    tag.value = 'button'
    await render({
      setup: () => () =>
        h('div', { style: roomy }, [
          h(TPopover, { title: 'Shipping' }, { trigger: () => h(SwappingTrigger) }),
        ]),
    })
    await userEvent.click(trigger())
    await shown()
    tag.value = 'a'
    await nextTick()
    const link = element('a.btn')
    expect(link.getAttribute('aria-expanded')).toBe('true')
    expect(link.getAttribute('aria-controls')).toBe(element('.popover').id)
    await userEvent.click(link)
    await gone()
    expect(link.getAttribute('aria-expanded')).toBe('false')
  })

  test('Escape after the trigger swaps its root while open returns focus to the new trigger', async () => {
    tag.value = 'button'
    await render(TPopover, { props: { title: 'Shipping' }, slots: { trigger: () => h(SwappingTrigger) } })
    await userEvent.click(trigger())
    await shown()
    tag.value = 'a'
    await nextTick()
    await userEvent.keyboard('{Escape}')
    await gone()
    expect(document.activeElement).toBe(element('a.btn'))
  })

  test('the open popover has no axe violations or incomplete contrast results', async () => {
    await render({
      setup: () => () =>
        h('main', { style: roomy }, [
          h(
            TPopover,
            { open: true, placement: 'bottom', title: 'Shipping', content: 'Two working days.' },
            {
              trigger: button,
            },
          ),
        ]),
    })
    await shown()
    await expect.poll(() => getComputedStyle(element('.popover')).opacity).toBe('1')
    // Region is a page rule: the popover portals to body, outside the page's landmarks.
    await expectNoAxeViolations(document.body, { rules: { region: { enabled: false } } })
    // The arrow's tip meets the trigger (Bootstrap's 8px offset is the arrow's height), so axe reads the trigger's
    // background as partly covered; the popover's own text is checked for an undecided contrast result.
    await expectNoAxeViolations(element('.popover'), {}, { incomplete: true })
  })
})
