import { userEvent } from 'vitest/browser'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { cleanup, render } from 'vitest-browser-vue'
import { cdp } from 'vitest/browser'
import { h, nextTick, ref, type VNode } from 'vue'
import { TButton, TCollapse } from '../src/index'
import { expectNoAxeViolations } from './support/axe'
import { expectClassContract } from './support/class-contract'

function element(root: ParentNode, selector: string): HTMLElement {
  const found = root.querySelector<HTMLElement>(selector)
  if (!found) throw new Error(`Missing ${selector}`)
  return found
}
const panel = (root: ParentNode) => element(root, '.collapse, .collapsing')
const trigger = (root: ParentNode) => element(root, 'button') as HTMLButtonElement
const visible = (node: HTMLElement) => getComputedStyle(node).display !== 'none'
async function settle(): Promise<void> {
  for (let tick = 0; tick < 4; tick++) await nextTick()
}
// Polls until the panel is at rest, so a spec waits for the height transition to end. The bound is loose because the
// move ends on a timer, which a loaded machine can run late.
async function rest(root: ParentNode): Promise<void> {
  await settle()
  await vi.waitFor(
    () => {
      expect(root.querySelector('.collapsing')).toBeNull()
    },
    { timeout: 5000 },
  )
}
// Holds the panel's running height transition at `time` ms in. A loaded machine can starve the page of frames, and a
// transition sampled by real time then never seems to move, so a spec that needs a panel mid-move seeks it instead.
// The move still ends on its own timer.
function seek(node: HTMLElement, time: number): CSSTransition {
  const move = node
    .getAnimations()
    .find(
      (animation): animation is CSSTransition =>
        animation instanceof CSSTransition && animation.transitionProperty === 'height',
    )
  if (!move) throw new Error('The panel has no running height transition')
  move.pause()
  move.currentTime = time
  return move
}

let speed: HTMLStyleElement | undefined
// Overrides Bootstrap's 0.35s height transition, so a spec can catch a panel mid-move or skip the move.
function motion(duration: string): void {
  speed?.remove()
  speed = document.createElement('style')
  speed.textContent = `.collapsing { transition-duration: ${duration} !important; }`
  document.head.append(speed)
}

const body = 'Tabler offers a modern, responsive design with a clean aesthetic.'
const slots = {
  trigger: ({ open }: { open: boolean }) =>
    h('button', { type: 'button', class: 'btn' }, open ? 'Hide' : 'Show'),
  default: ({ open }: { open: boolean }) =>
    h('p', { style: 'margin: 0; padding: 1rem' }, `${body}${open ? ' (open)' : ''}`),
}

// A parent that applies each update, as `v-model` does.
type CollapseSlots = Partial<Record<'trigger' | 'default', (props: { open: boolean }) => VNode>>

async function renderModel(
  initial: boolean,
  extra: Record<string, unknown> = {},
  slotSet: CollapseSlots = slots,
) {
  const updates: boolean[] = []
  const model = ref(initial)
  const screen = await render({
    render: () =>
      h(
        TCollapse,
        {
          modelValue: model.value,
          'onUpdate:modelValue': (value: boolean) => {
            updates.push(value)
            model.value = value
          },
          ...extra,
        },
        slotSet,
      ),
  })
  return { screen, model, updates, root: screen.container }
}

describe.each(['light', 'dark'])('%s collapse', (theme) => {
  beforeEach(() => {
    document.documentElement.setAttribute('data-bs-theme', theme)
    motion('120ms')
  })
  afterEach(() => {
    cleanup()
    speed?.remove()
    speed = undefined
    document.documentElement.removeAttribute('data-bs-theme')
  })

  test('renders a closed Bootstrap collapse whose trigger names its panel', async () => {
    const screen = await render(TCollapse, { slots, attrs: { id: 'details' } })
    const root = screen.container
    // One root element, so attributes fall through to it.
    const wrapper = element(root, ':scope > div')
    expect(wrapper.id).toBe('details')
    expect(trigger(root).getAttribute('aria-expanded')).toBe('false')
    expect(trigger(root).textContent).toBe('Show')
    expect(panel(root).className).toBe('collapse')
    expect(panel(root).id).not.toBe('')
    expect(trigger(root).getAttribute('aria-controls')).toBe(panel(root).id)
    expect(document.getElementById(panel(root).id)).toBe(panel(root))
    expect(visible(panel(root))).toBe(false)
    // The panel's content is in the page while closed, as Bootstrap's is.
    expect(panel(root).textContent).toBe(body)
    expectClassContract(root)
    await expectNoAxeViolations(root)
  })

  test('opens with Bootstrap .collapsing from no height to the content, then rests as .collapse.show', async () => {
    const { root, updates } = await renderModel(false)
    trigger(root).click()
    await settle()
    expect(updates).toEqual([true])
    expect(trigger(root).getAttribute('aria-expanded')).toBe('true')
    expect(trigger(root).textContent).toBe('Hide')
    expect(panel(root).className).toBe('collapsing')
    expect(visible(panel(root))).toBe(true)
    expect(panel(root).style.height).toBe(`${String(panel(root).scrollHeight)}px`)
    await rest(root)
    expect(panel(root).className).toBe('collapse show')
    expect(panel(root).style.height).toBe('')
    expect(visible(panel(root))).toBe(true)
    expect(panel(root).getBoundingClientRect().height).toBeGreaterThan(0)
    expect(panel(root).textContent).toBe(`${body} (open)`)
    expectClassContract(root)
    await expectNoAxeViolations(root)
  })

  test('closes with .collapsing from its height to none, then rests hidden as .collapse', async () => {
    const { root, updates } = await renderModel(true)
    expect(panel(root).className).toBe('collapse show')
    const height = panel(root).getBoundingClientRect().height
    expect(height).toBeGreaterThan(0)
    trigger(root).click()
    await settle()
    expect(updates).toEqual([false])
    expect(panel(root).className).toBe('collapsing')
    expect(panel(root).style.height).toBe('0px')
    expect(visible(panel(root))).toBe(true)
    // Mid-move the panel is between its full height and none.
    const move = seek(panel(root), 60)
    const now = panel(root).getBoundingClientRect().height
    expect(now).toBeGreaterThan(0)
    expect(now).toBeLessThan(height)
    move.play()
    await rest(root)
    expect(panel(root).className).toBe('collapse')
    expect(panel(root).style.height).toBe('')
    // The move hands the panel back to the Transition, which hides it as the server render does.
    expect(panel(root).style.display).toBe('none')
    expect(visible(panel(root))).toBe(false)
    expect(trigger(root).getAttribute('aria-expanded')).toBe('false')
  })

  test('an open panel on mount shows at once, with no move', async () => {
    const { root } = await renderModel(true)
    expect(panel(root).className).toBe('collapse show')
    expect(panel(root).style.height).toBe('')
    expect(visible(panel(root))).toBe(true)
    expect(trigger(root).getAttribute('aria-expanded')).toBe('true')
  })

  test('the model opens and closes the panel without a trigger', async () => {
    const { root, model, updates } = await renderModel(false, {}, { default: slots.default })
    expect(root.querySelector('button')).toBeNull()
    model.value = true
    await settle()
    expect(panel(root).className).toBe('collapsing')
    await rest(root)
    expect(panel(root).className).toBe('collapse show')
    model.value = false
    await settle()
    await rest(root)
    expect(panel(root).className).toBe('collapse')
    expect(visible(panel(root))).toBe(false)
    expect(updates).toEqual([])
  })

  test('Enter and Space on the trigger toggle the panel', async () => {
    const { root, updates } = await renderModel(false)
    trigger(root).focus()
    await userEvent.keyboard('{Enter}')
    await rest(root)
    expect(panel(root).className).toBe('collapse show')
    await userEvent.keyboard(' ')
    await rest(root)
    expect(panel(root).className).toBe('collapse')
    expect(updates).toEqual([true, false])
    expect(document.activeElement).toBe(trigger(root))
  })

  test('a disabled collapse ignores its trigger', async () => {
    const { root, updates } = await renderModel(false, { disabled: true })
    expect(trigger(root).disabled).toBe(true)
    trigger(root).click()
    await settle()
    expect(updates).toEqual([])
    expect(panel(root).className).toBe('collapse')
  })

  test('a trigger component receives the toggle, its state and the panel id', async () => {
    const { root, updates } = await renderModel(
      false,
      {},
      {
        trigger: ({ open }: { open: boolean }) =>
          h(TButton, { color: 'primary' }, () => (open ? 'Hide' : 'Show')),
        default: slots.default,
      },
    )
    const button = trigger(root)
    expect(button.classList.contains('btn')).toBe(true)
    expect(button.getAttribute('aria-controls')).toBe(panel(root).id)
    button.click()
    await rest(root)
    expect(updates).toEqual([true])
    expect(button.getAttribute('aria-expanded')).toBe('true')
    expect(panel(root).className).toBe('collapse show')
  })

  test('reversing mid-move ends in the last state asked for', async () => {
    motion('400ms')
    const { root, updates } = await renderModel(false)
    trigger(root).click()
    await settle()
    expect(panel(root).className).toBe('collapsing')
    // Partway open, so a turn back can be told apart from a start at either end.
    seek(panel(root), 150)
    const full = panel(root).scrollHeight
    const partway = panel(root).getBoundingClientRect().height
    expect(partway).toBeGreaterThan(0)
    expect(partway).toBeLessThan(full)
    // Close again while still opening: the panel shrinks from where it is and rests closed, and the opening's own end
    // never marks it shown on the way.
    const classes: string[] = []
    const observer = new MutationObserver(() => classes.push(panel(root).className))
    observer.observe(panel(root), { attributeFilter: ['class'] })
    trigger(root).click()
    await settle()
    expect(panel(root).className).toBe('collapsing')
    expect(panel(root).style.height).toBe('0px')
    // It turns back from where it was, neither snapping shut nor jumping open first.
    const turned = panel(root).getBoundingClientRect().height
    expect(turned).toBeGreaterThan(0)
    expect(turned).toBeLessThan(full)
    await rest(root)
    await new Promise((resolve) => setTimeout(resolve, 450))
    observer.disconnect()
    expect(classes).toEqual(['collapse'])
    expect(panel(root).className).toBe('collapse')
    expect(visible(panel(root))).toBe(false)
    // And open while closing: it grows back and rests open.
    trigger(root).click()
    await settle()
    trigger(root).click()
    await settle()
    trigger(root).click()
    await settle()
    await rest(root)
    expect(panel(root).className).toBe('collapse show')
    expect(panel(root).style.height).toBe('')
    expect(visible(panel(root))).toBe(true)
    expect(updates).toEqual([true, false, true, false, true])
  })

  test('a zero-length transition rests at once', async () => {
    motion('0s')
    const { root } = await renderModel(false)
    trigger(root).click()
    await settle()
    expect(panel(root).className).toBe('collapse show')
    expect(panel(root).style.height).toBe('')
    trigger(root).click()
    await settle()
    expect(panel(root).className).toBe('collapse')
    expect(visible(panel(root))).toBe(false)
  })

  test("reduced motion rests at once under Tabler's own rule", async () => {
    speed?.remove()
    speed = undefined
    const session = cdp()
    await session.send('Emulation.setEmulatedMedia', {
      features: [{ name: 'prefers-reduced-motion', value: 'reduce' }],
    })
    try {
      const { root } = await renderModel(false)
      trigger(root).click()
      await settle()
      expect(panel(root).className).toBe('collapse show')
      trigger(root).click()
      await settle()
      expect(panel(root).className).toBe('collapse')
    } finally {
      await session.send('Emulation.setEmulatedMedia', { features: [] })
    }
  })

  test('unmounting a resting panel is silent', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})
    try {
      const shown = ref(true)
      const screen = await render({
        render: () => (shown.value ? h(TCollapse, { modelValue: false }, slots) : h('p', 'gone')),
      })
      const node = panel(screen.container)
      shown.value = false
      await settle()
      await new Promise((resolve) => setTimeout(resolve, 200))
      expect(screen.container.textContent).toBe('gone')
      expect(node.isConnected).toBe(false)
      expect(warn).not.toHaveBeenCalled()
      expect(error).not.toHaveBeenCalled()
    } finally {
      warn.mockRestore()
      error.mockRestore()
    }
  })

  test('unmounting while opening stops the move', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    try {
      const shown = ref(true)
      const model = ref(false)
      const screen = await render({
        render: () => (shown.value ? h(TCollapse, { modelValue: model.value }, slots) : h('p', 'gone')),
      })
      const node = panel(screen.container)
      model.value = true
      await settle()
      expect(node.className).toBe('collapsing')
      shown.value = false
      await settle()
      await new Promise((resolve) => setTimeout(resolve, 200))
      // The detached panel keeps the height it was moving to: no late callback cleared it.
      expect(node.style.height).not.toBe('')
      expect(warn).not.toHaveBeenCalled()
    } finally {
      warn.mockRestore()
    }
  })
})
