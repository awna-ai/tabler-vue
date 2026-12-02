import { userEvent } from 'vitest/browser'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { cleanup, render } from 'vitest-browser-vue'
import { h, nextTick, shallowRef } from 'vue'
import { TSwitchIcon, type TSwitchIconToggleEvent } from '../src/index'
import { loadSwitchIcon } from '../src/widgets/switch-icon'
import { expectNoAxeViolations } from './support/axe'
import { expectClassContract } from './support/class-contract'
import { bodyChildren, expectWidgetReleased } from './support/widget-lifecycle'

function button(root: ParentNode): HTMLButtonElement {
  const found = root.querySelector('button')
  if (!found) throw new Error('Missing button')
  return found
}

// Resolves once the widget has loaded and registered its instance on the button.
async function loaded(root: ParentNode) {
  const SwitchIcon = await loadSwitchIcon()
  await expect.poll(() => SwitchIcon.getInstance(button(root))).not.toBeNull()
  return SwitchIcon
}

// A switch icon bound to a parent ref as `v-model` binds it. `accept` lets the parent take or reject each write.
async function renderBound(
  props: Record<string, unknown> = {},
  initial = false,
  accept: (value: boolean) => boolean = (value) => value,
) {
  const model = shallowRef(initial)
  const updates: boolean[] = []
  const screen = await render({
    render: () =>
      h(
        TSwitchIcon,
        {
          label: 'Like',
          modelValue: model.value,
          'onUpdate:modelValue': (value: boolean) => {
            updates.push(value)
            model.value = accept(value)
          },
          ...props,
        },
        // Icons are SVGs with no name of their own, as `@tabler/icons-vue` renders them.
        {
          off: () => h('svg', { class: 'icon text-secondary', 'aria-hidden': 'true', 'data-icon': 'off' }),
          on: () => h('svg', { class: 'icon text-red', 'aria-hidden': 'true', 'data-icon': 'on' }),
        },
      ),
  })
  return { screen, model, updates, root: screen.container }
}

function themed(name: string, body: () => void): void {
  describe.each(['light', 'dark'])(`%s ${name}`, (theme) => {
    beforeEach(() => {
      document.documentElement.setAttribute('data-bs-theme', theme)
    })
    afterEach(() => {
      cleanup()
      vi.restoreAllMocks()
      document.documentElement.removeAttribute('data-bs-theme')
    })
    body()
  })
}

themed('switch icon', () => {
  test("renders Tabler's switch icon: a button with both icons, its label and its pressed state", async () => {
    const { root } = await renderBound()
    await loaded(root)
    const control = button(root)
    expect(control.type).toBe('button')
    expect(control.classList.contains('switch-icon')).toBe(true)
    expect(control.classList.contains('active')).toBe(false)
    expect(control.getAttribute('aria-label')).toBe('Like')
    expect(control.getAttribute('aria-pressed')).toBe('false')
    expect(control.querySelector('.switch-icon-a > [data-icon="off"]')).not.toBeNull()
    expect(control.querySelector('.switch-icon-b > [data-icon="on"]')).not.toBeNull()
    expectClassContract(root)
    await expectNoAxeViolations(root)
  })

  test('a click switches it on and off through its model', async () => {
    const { root, model, updates } = await renderBound()
    await loaded(root)
    const control = button(root)
    await userEvent.click(control)
    expect(updates).toEqual([true])
    expect(model.value).toBe(true)
    await nextTick()
    expect(control.classList.contains('active')).toBe(true)
    expect(control.getAttribute('aria-pressed')).toBe('true')
    await userEvent.click(control)
    expect(updates).toEqual([true, false])
    await nextTick()
    expect(control.classList.contains('active')).toBe(false)
    expect(control.getAttribute('aria-pressed')).toBe('false')
    await expectNoAxeViolations(root)
  })

  test('Enter and Space switch it from the keyboard', async () => {
    const { root, updates } = await renderBound()
    await loaded(root)
    button(root).focus()
    await userEvent.keyboard('{Enter}')
    await userEvent.keyboard(' ')
    expect(updates).toEqual([true, false])
  })

  test('a model set by the parent shows on the button and in the widget', async () => {
    const { root, model } = await renderBound()
    const SwitchIcon = await loaded(root)
    model.value = true
    await nextTick()
    const control = button(root)
    expect(control.classList.contains('active')).toBe(true)
    expect(control.getAttribute('aria-pressed')).toBe('true')
    const instance = SwitchIcon.getInstance(control) as { isActive: boolean } | null
    expect(instance?.isActive).toBe(true)
  })

  test('a parent that rejects a switch keeps it showing its model', async () => {
    const { root, updates } = await renderBound({}, false, () => false)
    await loaded(root)
    const control = button(root)
    await userEvent.click(control)
    expect(updates).toEqual([true])
    await nextTick()
    await nextTick()
    expect(control.classList.contains('active')).toBe(false)
    expect(control.getAttribute('aria-pressed')).toBe('false')
  })

  test('a toggle listener can cancel the switch', async () => {
    const { root, updates } = await renderBound({
      onToggle: (event: TSwitchIconToggleEvent) => {
        expect(event.active).toBe(true)
        event.preventDefault()
      },
    })
    await loaded(root)
    await userEvent.click(button(root))
    expect(updates).toEqual([])
    expect(button(root).classList.contains('active')).toBe(false)
  })

  test('a toggle listener can hold the switch on a promise, which shows the spinner until it resolves', async () => {
    let finish!: () => void
    const pending = new Promise<void>((resolve) => {
      finish = resolve
    })
    const { root, updates } = await renderBound({
      onToggle: (event: TSwitchIconToggleEvent) => {
        event.wait(pending)
      },
    })
    await loaded(root)
    const control = button(root)
    await userEvent.click(control)
    expect(updates).toEqual([])
    expect(control.classList.contains('switch-icon-loading')).toBe(true)
    expect(control.getAttribute('aria-busy')).toBe('true')
    expectClassContract(root)
    finish()
    await expect.poll(() => updates).toEqual([true])
    await expect.poll(() => control.classList.contains('switch-icon-loading')).toBe(false)
    expect(control.hasAttribute('aria-busy')).toBe(false)
    expect(control.classList.contains('active')).toBe(true)
  })

  test('a re-render while held keeps the spinner, and a second press waits', async () => {
    let finish!: () => void
    const pending = new Promise<void>((resolve) => {
      finish = resolve
    })
    const variant = shallowRef<'fade' | 'flip'>('fade')
    const model = shallowRef(false)
    const toggles: boolean[] = []
    const screen = await render({
      render: () =>
        h(TSwitchIcon, {
          label: 'Like',
          variant: variant.value,
          modelValue: model.value,
          'onUpdate:modelValue': (value: boolean) => (model.value = value),
          // An optimistic parent sets the model at once, then holds the switch on the save.
          onToggle: (event: TSwitchIconToggleEvent) => {
            toggles.push(event.active)
            model.value = event.active
            event.wait(pending)
          },
        }),
    })
    const root = screen.container
    await loaded(root)
    const control = button(root)
    await userEvent.click(control)
    await nextTick()
    variant.value = 'flip'
    await nextTick()
    expect(control.classList.contains('switch-icon-loading')).toBe(true)
    expect(control.getAttribute('aria-busy')).toBe('true')
    // Tabler's spinner turns pointer events off; a keyboard press still clicks, so dispatch one.
    control.click()
    expect(toggles).toEqual([true])
    finish()
    await expect.poll(() => control.classList.contains('switch-icon-loading')).toBe(false)
    expect(control.hasAttribute('aria-busy')).toBe(false)
    expect(control.classList.contains('active')).toBe(true)
    expect(control.className).toBe('switch-icon switch-icon-flip active')
    // A re-render after the hold has ended keeps the spinner off.
    variant.value = 'fade'
    await nextTick()
    expect(control.className).toBe('switch-icon switch-icon-fade active')
    expect(control.hasAttribute('aria-busy')).toBe(false)
  })

  test('a rejected hold clears the spinner, keeps the switch, and leaves no unhandled rejection', async () => {
    const unhandled = vi.fn()
    window.addEventListener('unhandledrejection', unhandled)
    try {
      let fail!: (reason: unknown) => void
      const pending = new Promise<void>((_, reject) => {
        fail = reject
      })
      const { root, updates } = await renderBound({
        onToggle: (event: TSwitchIconToggleEvent) => {
          event.wait(pending)
        },
      })
      await loaded(root)
      const control = button(root)
      await userEvent.click(control)
      expect(control.classList.contains('switch-icon-loading')).toBe(true)
      pending.catch(() => undefined)
      fail(new Error('save failed'))
      await expect.poll(() => control.classList.contains('switch-icon-loading')).toBe(false)
      expect(updates).toEqual([])
      expect(control.classList.contains('active')).toBe(false)
      await new Promise((resolve) => setTimeout(resolve, 50))
      expect(unhandled).not.toHaveBeenCalled()
    } finally {
      window.removeEventListener('unhandledrejection', unhandled)
    }
  })

  test('the spinner follows what Tabler holds on: not after a cancel, not after the listener returns, the last promise', async () => {
    let finishSlow!: () => void
    const slow = new Promise<void>((resolve) => {
      finishSlow = resolve
    })
    const cases: [string, (event: TSwitchIconToggleEvent) => void | Promise<void>][] = [
      [
        'wait then cancel',
        (event) => {
          event.wait(slow)
          event.preventDefault()
        },
      ],
      [
        'wait after an await',
        async (event) => {
          await Promise.resolve()
          event.wait(slow)
        },
      ],
      [
        'two waits',
        (event) => {
          event.wait(slow)
          event.wait(Promise.resolve())
        },
      ],
    ]
    for (const [name, onToggle] of cases) {
      const toggles: boolean[] = []
      const { root } = await renderBound({
        onToggle: (event: TSwitchIconToggleEvent) => {
          toggles.push(event.active)
          return onToggle(event)
        },
      })
      await loaded(root)
      const control = button(root)
      await userEvent.click(control)
      await new Promise((resolve) => setTimeout(resolve, 20))
      expect(control.classList.contains('switch-icon-loading'), name).toBe(false)
      expect(control.hasAttribute('aria-busy'), name).toBe(false)
      control.click()
      expect(toggles, name).toHaveLength(2)
      cleanup()
    }
    finishSlow()
  })

  test("the spinner follows other listeners too: an ancestor's cancel, and an ancestor's later wait", async () => {
    for (const ending of ['cancel', 'capture cancel', 'returnValue', 'wait'] as const) {
      let finishOurs!: () => void
      const ours = new Promise<void>((resolve) => {
        finishOurs = resolve
      })
      let finishTheirs!: () => void
      const theirs = new Promise<void>((resolve) => {
        finishTheirs = resolve
      })
      const toggles: boolean[] = []
      const screen = await render({
        render: () =>
          h(
            'div',
            {
              ref: (wrapper) => {
                ;(wrapper as HTMLElement | null)?.addEventListener(
                  'toggle.bs.switch-icon',
                  (event) => {
                    if (ending === 'wait') (event as Event & TSwitchIconToggleEvent).wait(theirs)
                    // The legacy `returnValue = false`, which pages still use to cancel.
                    else if (ending === 'returnValue') Reflect.set(event, 'returnValue', false)
                    else event.preventDefault()
                  },
                  { capture: ending === 'capture cancel' },
                )
              },
            },
            [
              h(TSwitchIcon, {
                label: 'Like',
                onToggle: (event: TSwitchIconToggleEvent) => {
                  toggles.push(event.active)
                  event.wait(ours)
                },
              }),
            ],
          ),
      })
      const root = screen.container
      await loaded(root)
      const control = button(root)
      await userEvent.click(control)
      await nextTick()
      if (ending !== 'wait') {
        expect(control.classList.contains('switch-icon-loading'), ending).toBe(false)
      } else {
        finishOurs()
        await new Promise((resolve) => setTimeout(resolve, 20))
        // Tabler holds on the last promise, the ancestor's, so the spinner stays and a press waits.
        expect(control.classList.contains('switch-icon-loading'), ending).toBe(true)
        control.click()
        expect(toggles, ending).toEqual([true])
        finishTheirs()
        await expect.poll(() => control.classList.contains('switch-icon-loading')).toBe(false)
      }
      finishOurs()
      finishTheirs()
      cleanup()
    }
  })

  test("an ancestor's wait or cancel after an await is ignored, as Tabler ignores it", async () => {
    for (const late of ['wait', 'cancel'] as const) {
      let finish!: () => void
      const ours = new Promise<void>((resolve) => {
        finish = resolve
      })
      const never = new Promise<void>(() => undefined)
      const variant = shallowRef<'fade' | 'flip'>('fade')
      const toggles: boolean[] = []
      const screen = await render({
        render: () =>
          h(
            'div',
            {
              ref: (wrapper) => {
                ;(wrapper as HTMLElement | null)?.addEventListener(
                  'toggle.bs.switch-icon',
                  // As an async listener does after an `await`: the call is queued before the component decides.
                  (event) => {
                    void Promise.resolve().then(() => {
                      if (late === 'wait') (event as Event & TSwitchIconToggleEvent).wait(never)
                      else event.preventDefault()
                    })
                  },
                  { capture: true },
                )
              },
            },
            [
              h(TSwitchIcon, {
                label: 'Like',
                variant: variant.value,
                onToggle: (event: TSwitchIconToggleEvent) => {
                  toggles.push(event.active)
                  if (late === 'cancel') event.wait(ours)
                },
              }),
            ],
          ),
      })
      const root = screen.container
      await loaded(root)
      const control = button(root)
      await userEvent.click(control)
      await new Promise((resolve) => setTimeout(resolve, 20))
      variant.value = 'flip'
      await nextTick()
      // A late wait: Tabler never held, so no spinner. A late cancel: Tabler holds on ours, so the spinner stays.
      expect(control.classList.contains('switch-icon-loading'), late).toBe(late === 'cancel')
      control.click()
      expect(toggles, late).toHaveLength(late === 'cancel' ? 1 : 2)
      finish()
      cleanup()
    }
  })

  test("each variant adds Tabler's animation class, and an unknown variant adds none", async () => {
    for (const [variant, expected] of [
      ['fade', 'switch-icon-fade'],
      ['flip', 'switch-icon-flip'],
      ['scale', 'switch-icon-scale'],
      ['slide-up', 'switch-icon-slide-up'],
      ['slide-down', 'switch-icon-slide-down'],
      ['slide-left', 'switch-icon-slide-left'],
      ['slide-right', 'switch-icon-slide-right'],
      ['slide-start', 'switch-icon-slide-start'],
      ['slide-end', 'switch-icon-slide-end'],
    ] as const) {
      const { root } = await renderBound({ variant })
      expect(button(root).className).toBe(`switch-icon ${expected}`)
      expectClassContract(root)
      cleanup()
    }
    const { root } = await renderBound({ variant: 'toString' })
    expect(button(root).className).toBe('switch-icon')
  })

  test('a disabled switch icon ignores clicks', async () => {
    const { root, updates } = await renderBound({ disabled: true })
    await loaded(root)
    const control = button(root)
    expect(control.disabled).toBe(true)
    control.click()
    expect(updates).toEqual([])
    await expectNoAxeViolations(root)
  })

  test('the click does not reach a clickable row around it', async () => {
    const rowClick = vi.fn()
    const model = shallowRef(false)
    const screen = await render({
      render: () =>
        h('div', { onClick: rowClick }, [
          h(TSwitchIcon, {
            label: 'Star',
            modelValue: model.value,
            'onUpdate:modelValue': (value: boolean) => (model.value = value),
          }),
        ]),
    })
    await loaded(screen.container)
    await userEvent.click(button(screen.container))
    expect(model.value).toBe(true)
    expect(rowClick).not.toHaveBeenCalled()
  })

  test('unmounting releases the widget and leaves nothing behind', async () => {
    const before = bodyChildren()
    const { screen, root } = await renderBound()
    const SwitchIcon = await loaded(root)
    const control = button(root)
    await screen.unmount()
    expectWidgetReleased(SwitchIcon, control, before, root)
  })

  test('a widget that fails to start emits load-error and leaves a plain button', async () => {
    const SwitchIcon = await loadSwitchIcon()
    const reason = new Error('create failed')
    vi.spyOn(SwitchIcon, 'getOrCreateInstance').mockImplementationOnce(() => {
      throw reason
    })
    const errors: unknown[] = []
    const { root } = await renderBound({ 'onLoad-error': (error: unknown) => errors.push(error) })
    await expect.poll(() => errors).toEqual([reason])
    expect(button(root).getAttribute('aria-pressed')).toBe('false')
  })
})
