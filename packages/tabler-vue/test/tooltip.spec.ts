import { userEvent } from 'vitest/browser'
import { afterEach, beforeEach, describe, expect, test } from 'vitest'
import { cleanup, render } from 'vitest-browser-vue'
import { defineComponent, h, nextTick, ref } from 'vue'
import { TModal, TTooltip, type TooltipPlacement } from '../src/index'
import { expectNoAxeViolations } from './support/axe'
import { expectClassContract } from './support/class-contract'

const sides = ['top', 'bottom', 'left', 'right'] as const
const sideClass = {
  top: 'bs-tooltip-top',
  bottom: 'bs-tooltip-bottom',
  left: 'bs-tooltip-start',
  right: 'bs-tooltip-end',
} as const

function element(selector: string): HTMLElement {
  const found = document.querySelector(selector)
  if (!(found instanceof HTMLElement)) throw new Error(`Missing element: ${selector}`)
  return found
}
const tooltip = () => document.querySelector<HTMLElement>('.tooltip')
const trigger = () => element('button.btn')
function centre(box: DOMRect, axis: 'x' | 'y'): number {
  return axis === 'x' ? box.left + box.width / 2 : box.top + box.height / 2
}
function near(actual: number, expected: number) {
  expect(Math.abs(actual - expected)).toBeLessThanOrEqual(1)
}
const button = () => h('button', { type: 'button', class: 'btn' }, 'Save')
const roomy = 'padding: 160px; display: flex; justify-content: center'

async function gone() {
  await expect.poll(() => tooltip(), { timeout: 1000 }).toBeNull()
}
async function shown() {
  await expect.poll(() => document.querySelector('.tooltip.show')).not.toBeNull()
}

describe.each(['light', 'dark'])('%s tooltip', (theme) => {
  beforeEach(() => {
    document.documentElement.setAttribute('data-bs-theme', theme)
  })
  afterEach(() => {
    cleanup()
    document.documentElement.removeAttribute('data-bs-theme')
  })

  test.each(sides)('places the arrow on %s, 6px off the trigger, inside the class contract', async (side) => {
    await render({
      setup: () => () =>
        h('div', { style: roomy }, [
          h(TTooltip, { open: true, placement: side, text: 'Saves the draft' }, { trigger: button }),
        ]),
    })
    await shown()
    await expect
      .poll(() => {
        const tip = element('.tooltip')
        const box = tip.getBoundingClientRect()
        const reference = trigger().getBoundingClientRect()
        expect([...tip.classList].filter((name) => name.startsWith('bs-tooltip-'))).toEqual([sideClass[side]])
        expect(tip.getAttribute('role')).toBe('tooltip')
        expect(trigger().getAttribute('aria-describedby')).toBe(tip.id)
        expect(element('.tooltip-inner').textContent).toBe('Saves the draft')
        const gap = {
          top: reference.top - box.bottom,
          bottom: box.top - reference.bottom,
          left: reference.left - box.right,
          right: box.left - reference.right,
        }
        near(gap[side], 6)
        const axis = side === 'top' || side === 'bottom' ? 'x' : 'y'
        near(centre(element('.tooltip-arrow').getBoundingClientRect(), axis), centre(reference, axis))
        expectClassContract(document.body)
        return true
      })
      .toBe(true)
  })

  test('an unknown placement falls back to top', async () => {
    const invalidPlacement: TooltipPlacement = 'middle' as TooltipPlacement
    await render({
      setup: () => () =>
        h('div', { style: roomy }, [
          h(
            TTooltip,
            { open: true, placement: invalidPlacement, text: 'Saves the draft' },
            { trigger: button },
          ),
        ]),
    })
    await expect.poll(() => document.querySelector('.tooltip.bs-tooltip-top')).not.toBeNull()
  })

  test('hover shows it and leaving hides it, with the trigger described only while shown', async () => {
    await render(TTooltip, { props: { text: 'Saves the draft' }, slots: { trigger: button } })
    expect(tooltip()).toBeNull()
    expect(trigger().hasAttribute('aria-describedby')).toBe(false)
    await userEvent.hover(trigger())
    await shown()
    expect(trigger().getAttribute('aria-describedby')).toBe(element('.tooltip').id)
    await userEvent.unhover(trigger())
    await gone()
    expect(trigger().hasAttribute('aria-describedby')).toBe(false)
  })

  test('the pointer can move onto the tooltip without it closing', async () => {
    await render({
      setup: () => () =>
        h('div', { style: roomy }, [h(TTooltip, { text: 'Saves the draft' }, { trigger: button })]),
    })
    await userEvent.hover(trigger())
    await shown()
    // The pointer spends a moment in the gap between the trigger and the tooltip, then enters the tooltip inside the
    // hide delay. Both steps are events in the page: a pointer round trip can outlast the delay on a loaded machine.
    trigger().dispatchEvent(new MouseEvent('mouseleave'))
    await new Promise((resolve) => setTimeout(resolve, 40))
    element('.tooltip').dispatchEvent(new MouseEvent('mouseenter'))
    await new Promise((resolve) => setTimeout(resolve, 300))
    expect(document.querySelector('.tooltip.show')).not.toBeNull()
    // The real pointer reaches it too: leaving the trigger for the tooltip in one move keeps it open.
    await userEvent.hover(element('.tooltip-inner'))
    await new Promise((resolve) => setTimeout(resolve, 300))
    expect(document.querySelector('.tooltip.show')).not.toBeNull()
    await userEvent.unhover(element('.tooltip-inner'))
    await gone()
  })

  test('keyboard focus shows it, blur hides it, and a mouse press alone does not', async () => {
    await render({
      setup: () => () =>
        h('div', [
          h(TTooltip, { text: 'Saves the draft' }, { trigger: button }),
          h('a', { href: '#next' }, 'Next'),
        ]),
    })
    await userEvent.tab()
    expect(document.activeElement).toBe(trigger())
    await shown()
    // Focus holds it while the pointer passes over and leaves.
    await userEvent.hover(trigger())
    await userEvent.unhover(trigger())
    await new Promise((resolve) => setTimeout(resolve, 300))
    expect(document.querySelector('.tooltip.show')).not.toBeNull()
    await userEvent.tab()
    await gone()
    await userEvent.click(trigger())
    await userEvent.unhover(trigger())
    await gone()
    expect(document.activeElement).toBe(trigger())
  })

  test('Escape hides it while hovered and focused, and it stays hidden until the next enter', async () => {
    await render(TTooltip, { props: { text: 'Saves the draft' }, slots: { trigger: button } })
    await userEvent.hover(trigger())
    await shown()
    await userEvent.keyboard('{Escape}')
    await gone()
    await new Promise((resolve) => setTimeout(resolve, 200))
    expect(tooltip()).toBeNull()
    await userEvent.unhover(trigger())
    await userEvent.hover(trigger())
    await shown()
    await userEvent.unhover(trigger())
    await gone()
    await userEvent.tab()
    await shown()
    await userEvent.keyboard('{Escape}')
    await gone()
    expect(document.activeElement).toBe(trigger())
  })

  test('Escape inside a dialog closes the tooltip first and the dialog next', async () => {
    const open = ref(true)
    await render({
      setup: () => () =>
        h(
          TModal,
          { open: open.value, title: 'Settings', 'onUpdate:open': (value: boolean) => (open.value = value) },
          () =>
            h('div', { style: 'display: flex; justify-content: center' }, [
              h(TTooltip, { text: 'Saves the draft' }, { trigger: button }),
            ]),
        ),
    })
    await userEvent.hover(trigger())
    await shown()
    expect(element('.tooltip').closest('[role="dialog"]')).toBe(element('.modal-dialog[role="dialog"]'))
    await userEvent.keyboard('{Escape}')
    await gone()
    await nextTick()
    expect(open.value).toBe(true)
    await userEvent.keyboard('{Escape}')
    await expect.poll(() => open.value).toBe(false)
  })

  test('an Escape another handler has already taken leaves it shown', async () => {
    await render(TTooltip, { props: { text: 'Saves the draft' }, slots: { trigger: button } })
    await userEvent.hover(trigger())
    await shown()
    const take = (event: KeyboardEvent) => {
      event.preventDefault()
    }
    document.addEventListener('keydown', take, true)
    try {
      await userEvent.keyboard('{Escape}')
      await new Promise((resolve) => setTimeout(resolve, 200))
      expect(document.querySelector('.tooltip.show')).not.toBeNull()
    } finally {
      document.removeEventListener('keydown', take, true)
    }
  })

  test('v-model:open reports each change and a parent can hold it shut', async () => {
    const updates: boolean[] = []
    const model = ref(false)
    const locked = ref(false)
    await render({
      setup: () => () =>
        h(
          TTooltip,
          {
            text: 'Saves the draft',
            open: model.value,
            'onUpdate:open': (value: boolean) => {
              updates.push(value)
              if (!locked.value) model.value = value
            },
          },
          { trigger: button },
        ),
    })
    await userEvent.hover(trigger())
    await shown()
    await userEvent.unhover(trigger())
    await gone()
    expect(updates).toEqual([true, false])
    locked.value = true
    await userEvent.hover(trigger())
    await new Promise((resolve) => setTimeout(resolve, 200))
    expect(tooltip()).toBeNull()
    expect(updates).toEqual([true, false, true])
  })

  test('the default slot replaces the text, and with neither it never shows', async () => {
    await render(TTooltip, {
      props: { text: 'Plain', open: true },
      slots: { trigger: button, default: () => h('strong', 'Rich') },
    })
    await shown()
    expect(element('.tooltip-inner').innerHTML).toBe('<strong>Rich</strong>')
    cleanup()
    await render(TTooltip, { props: { open: true }, slots: { trigger: button } })
    await new Promise((resolve) => setTimeout(resolve, 200))
    expect(tooltip()).toBeNull()
    expect(trigger().hasAttribute('aria-describedby')).toBe(false)
  })

  test("the trigger's own description stays, with the tooltip's id added while it shows", async () => {
    await render({
      setup: () => () =>
        h('div', [
          h('p', { id: 'hint' }, 'Drafts are kept for 30 days.'),
          h(
            TTooltip,
            { text: 'Saves the draft' },
            {
              trigger: () =>
                h('button', { type: 'button', class: 'btn', 'aria-describedby': 'hint' }, 'Save'),
            },
          ),
        ]),
    })
    expect(trigger().getAttribute('aria-describedby')).toBe('hint')
    await userEvent.hover(trigger())
    await shown()
    await expect.poll(() => trigger().getAttribute('aria-describedby')).toBe(`hint ${element('.tooltip').id}`)
    await userEvent.unhover(trigger())
    await gone()
    expect(trigger().getAttribute('aria-describedby')).toBe('hint')
  })

  test('a tooltip closed under the pointer still closes on blur after keyboard focus', async () => {
    await render({
      setup: () => () =>
        h('div', { style: roomy }, [
          h(TTooltip, { text: 'Saves the draft' }, { trigger: button }),
          h('a', { href: '#next' }, 'Next'),
        ]),
    })
    await userEvent.hover(trigger())
    await shown()
    await userEvent.hover(element('.tooltip-inner'))
    await userEvent.keyboard('{Escape}')
    await gone()
    // The removed tooltip sent no mouseleave. The pointer moves to the link; keyboard focus shows the tooltip
    // again, and a Tab away hides it.
    await userEvent.hover(element('a'))
    element('a').focus()
    await userEvent.tab({ shift: true })
    expect(document.activeElement).toBe(trigger())
    await shown()
    await userEvent.tab()
    await gone()
  })

  test("a change to the trigger's own description while it shows keeps the tooltip's id", async () => {
    const own = ref('hint')
    await render({
      setup: () => () =>
        h(
          TTooltip,
          { open: true, text: 'Saves the draft' },
          {
            trigger: () =>
              h('button', { type: 'button', class: 'btn', 'aria-describedby': own.value }, 'Save'),
          },
        ),
    })
    await shown()
    const id = element('.tooltip').id
    await expect.poll(() => trigger().getAttribute('aria-describedby')).toBe(`hint ${id}`)
    own.value = 'hint error'
    await expect.poll(() => trigger().getAttribute('aria-describedby')).toBe(`hint error ${id}`)
  })

  test('a trigger that swaps its own root element while it shows keeps the description', async () => {
    const tag = ref<'button' | 'a'>('button')
    // The swap happens inside the trigger's own render, so the tooltip itself does not re-render.
    const Trigger = defineComponent({
      setup:
        (_, { attrs }) =>
        () =>
          tag.value === 'button'
            ? h('button', { ...attrs, type: 'button', class: 'btn' }, 'Save')
            : h('a', { ...attrs, href: '#save', class: 'btn' }, 'Save'),
    })
    await render(TTooltip, {
      props: { open: true, text: 'Saves the draft' },
      slots: { trigger: () => h(Trigger) },
    })
    await shown()
    tag.value = 'a'
    await expect.poll(() => element('a.btn').getAttribute('aria-describedby')).toBe(element('.tooltip').id)
  })

  test('attributes go to the trigger, whose own handlers still run', async () => {
    let pressed = 0
    await render(TTooltip, {
      props: { text: 'Saves the draft' },
      attrs: { class: 'ms-2', 'data-test': 'save' },
      slots: {
        trigger: () => h('button', { type: 'button', class: 'btn', onClick: () => (pressed += 1) }, 'Save'),
      },
    })
    expect([...trigger().classList].sort()).toEqual(['btn', 'ms-2'])
    expect(trigger().dataset.test).toBe('save')
    await userEvent.click(trigger())
    expect(pressed).toBe(1)
  })

  test('the open tooltip has no axe violations or incomplete contrast results', async () => {
    await render({
      setup: () => () =>
        h('main', { style: roomy }, [
          h(TTooltip, { open: true, text: 'Saves the draft' }, { trigger: button }),
        ]),
    })
    await shown()
    await expect
      .poll(() => getComputedStyle(element('.tooltip')).opacity)
      .toBe(getComputedStyle(element('.tooltip')).getPropertyValue('--tblr-tooltip-opacity').trim())
    // Region is a page rule: the tooltip portals to body, outside the page's landmarks.
    await expectNoAxeViolations(
      document.body,
      { rules: { region: { enabled: false } } },
      { incomplete: true },
    )
  })
})
