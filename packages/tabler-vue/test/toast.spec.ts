import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { cleanup, render } from 'vitest-browser-vue'
import { cdp, userEvent } from 'vitest/browser'
import { defineComponent, h, nextTick, ref } from 'vue'
import {
  TConfigProvider,
  TModal,
  TOffcanvas,
  TToast,
  TToastHost,
  tablerColors,
  useToast,
  type ToastHandle,
  type ToastOptions,
  type ToastPlacement,
} from '../src/index'
import { expectNoAxeViolations } from './support/axe'
import { expectClassContract } from './support/class-contract'

// Set by the test config from TABLER_VUE_CORE: the CI matrix leg this run belongs to.
declare const __TABLER_VUE_CORE__: string

type ToastProps = InstanceType<typeof TToast>['$props']

function element(root: ParentNode, selector: string): HTMLElement {
  const found = root.querySelector<HTMLElement>(selector)
  if (!found) throw new Error(`Missing ${selector}`)
  return found
}
const toasts = () => [...document.querySelectorAll<HTMLElement>('.toast')]
const bodies = () => toasts().map((toast) => element(toast, '.toast-body').textContent)
// Polling and axe need real timers, so the fake-timer specs settle Vue's queue directly.
async function settle(): Promise<void> {
  for (let tick = 0; tick < 4; tick++) await nextTick()
}
const fakeTimers = () => vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })

let forced: HTMLStyleElement | undefined
function motion(duration: string): void {
  forced?.remove()
  forced = document.createElement('style')
  forced.textContent = `.toast.fade { transition-duration: ${duration} !important; }`
  document.head.append(forced)
}

async function single(props: Partial<ToastProps> = {}, slots: Record<string, () => unknown> = {}) {
  const open = ref(true)
  const closed = vi.fn()
  const update = vi.fn((value: boolean) => (open.value = value))
  const current = ref(props)
  const screen = await render({
    setup: () => () => [
      h('button', { id: 'origin' }, 'Origin'),
      h(
        TToast,
        {
          message: 'Saved 3 drafts',
          ...current.value,
          open: open.value,
          'onUpdate:open': update,
          onClosed: closed,
        },
        slots,
      ),
    ],
  })
  await settle()
  return { screen, open, closed, update, current }
}

function hostFixture(initial: { placement?: ToastPlacement; max?: number } = {}) {
  const visible = ref(true)
  const props = ref(initial)
  let api!: ReturnType<typeof useToast>
  const Caller = defineComponent({
    setup() {
      api = useToast()
      return () => h('button', { id: 'caller' }, 'Caller')
    },
  })
  return {
    visible,
    props,
    api: () => api,
    mount: () =>
      render({ setup: () => () => (visible.value ? h(TToastHost, props.value, () => h(Caller)) : null) }),
  }
}

describe.each(['light', 'dark'])('%s toast', (theme) => {
  // Tabler 1.6.0 colors the dark header with gray-500, below 4.5:1; 1.7.5 uses the secondary text color.
  const headerContrast =
    __TABLER_VUE_CORE__ === 'min' && theme === 'dark'
      ? { rules: { 'color-contrast': { enabled: false } } }
      : {}
  beforeEach(() => {
    document.documentElement.setAttribute('data-bs-theme', theme)
    motion('0s')
  })
  afterEach(() => {
    cleanup()
    vi.useRealTimers()
    forced?.remove()
    forced = undefined
    document.documentElement.removeAttribute('data-bs-theme')
  })

  test('renders Tabler markup with a status role by default', async () => {
    const { screen } = await single({ title: 'Drafts', meta: 'just now' })
    const toast = element(screen.container, '.toast')
    expect(toast.className).toBe('toast fade show')
    expect(toast.getAttribute('role')).toBe('status')
    expect(toast.getAttribute('aria-live')).toBe('polite')
    expect(toast.getAttribute('aria-atomic')).toBe('true')
    const header = element(toast, '.toast-header')
    expect(element(header, 'strong.me-auto').textContent).toBe('Drafts')
    expect(element(header, 'small').textContent).toBe('just now')
    const close = element(header, 'button.btn-close')
    expect(close.getAttribute('type')).toBe('button')
    expect(close.getAttribute('aria-label')).toBe('Close')
    expect(close.hasAttribute('data-bs-dismiss')).toBe(false)
    expect(element(toast, '.toast-body').textContent).toBe('Saved 3 drafts')
    expectClassContract(screen.container)
    await expectNoAxeViolations(screen.container, headerContrast)
  })

  test('the alert intent is assertive', async () => {
    const { screen } = await single({ intent: 'alert', title: 'Upload failed' })
    const toast = element(screen.container, '.toast')
    expect(toast.getAttribute('role')).toBe('alert')
    expect(toast.getAttribute('aria-live')).toBe('assertive')
    await expectNoAxeViolations(screen.container, headerContrast)
  })

  test('without a title the close button sits beside the body', async () => {
    const { screen } = await single()
    const toast = element(screen.container, '.toast')
    expect(toast.querySelector('.toast-header')).toBeNull()
    const row = element(toast, ':scope > .d-flex')
    expect(element(row, ':scope > .toast-body').textContent).toBe('Saved 3 drafts')
    expect(element(row, ':scope > button').className).toBe('btn-close me-2 m-auto')
    expectClassContract(screen.container)
    await expectNoAxeViolations(screen.container)
  })

  test('a toast that is not dismissible has no close button', async () => {
    const { screen } = await single({ dismissible: false })
    const toast = element(screen.container, '.toast')
    expect(toast.querySelector('button')).toBeNull()
    expect(element(toast, ':scope > .toast-body').textContent).toBe('Saved 3 drafts')
    const titled = await single({ dismissible: false, title: 'Drafts' })
    expect(titled.screen.container.querySelector('.toast-header button')).toBeNull()
  })

  test('every colour maps to its toast class', async () => {
    const { screen, current } = await single()
    for (const color of tablerColors) {
      current.value = { color }
      await nextTick()
      expect(element(screen.container, '.toast').className).toBe(`toast fade show toast-${color}`)
      expectClassContract(screen.container)
      // Tabler's toast colors tint all of the toast's text; the docs list the pairs below AA.
      await expectNoAxeViolations(screen.container, { rules: { 'color-contrast': { enabled: false } } })
    }
  })

  test('slots replace the title and the message, as text', async () => {
    const { screen } = await single(
      { title: 'Ignored', message: '<b>not html</b>' },
      { header: () => h('span', { class: 'slotted-title' }, 'Custom title') },
    )
    expect(element(screen.container, '.toast-header strong .slotted-title').textContent).toBe('Custom title')
    expect(element(screen.container, '.toast-body').innerHTML).toBe('&lt;b&gt;not html&lt;/b&gt;')
    const other = await single({}, { default: () => h('em', 'Custom body') })
    expect(element(other.screen.container, '.toast-body em').textContent).toBe('Custom body')
  })

  test('shows and hides with Bootstrap class steps', async () => {
    motion('200ms')
    const { screen, open, closed } = await single({ autohide: false })
    await expect.poll(() => element(screen.container, '.toast').className).toBe('toast fade show')
    open.value = false
    await nextTick()
    const toast = element(screen.container, '.toast')
    expect(toast.className).toBe('toast fade show showing')
    expect(closed).not.toHaveBeenCalled()
    // The case checks the class steps, not the leave's length: a loaded machine can take over a second to end it.
    await expect.poll(() => screen.container.querySelector('.toast'), { timeout: 5000 }).toBeNull()
    expect(closed).toHaveBeenCalledOnce()
  })

  test('the enter step starts from showing', async () => {
    motion('200ms')
    const open = ref(false)
    const screen = await render({
      setup: () => () => h(TToast, { message: 'Saved', autohide: false, open: open.value }),
    })
    open.value = true
    await nextTick()
    expect(element(screen.container, '.toast').className).toBe('toast fade show')
    expect(Number(getComputedStyle(element(screen.container, '.toast')).opacity)).toBeLessThan(1)
    await expect.poll(() => Number(getComputedStyle(element(screen.container, '.toast')).opacity)).toBe(1)
  })

  test('reduced motion hides at once', async () => {
    forced?.remove()
    forced = undefined
    const session = cdp()
    await session.send('Emulation.setEmulatedMedia', {
      features: [{ name: 'prefers-reduced-motion', value: 'reduce' }],
    })
    try {
      const { screen, open, closed } = await single({ autohide: false })
      open.value = false
      await settle()
      expect(screen.container.querySelector('.toast')).toBeNull()
      expect(closed).toHaveBeenCalledOnce()
    } finally {
      await session.send('Emulation.setEmulatedMedia', { features: [] })
    }
  })

  test('the close button and Escape close it, and focus returns to its origin', async () => {
    const { screen, update } = await single({ title: 'Drafts' })
    const origin = element(screen.container, '#origin')
    origin.focus()
    await userEvent.keyboard('{Tab}')
    expect(document.activeElement).toBe(element(screen.container, '.btn-close'))
    await userEvent.keyboard('{Escape}')
    await settle()
    expect(update).toHaveBeenCalledWith(false)
    expect(screen.container.querySelector('.toast')).toBeNull()
    expect(document.activeElement).toBe(origin)

    const second = await single({ title: 'Drafts' })
    element(second.screen.container, '.btn-close').click()
    await settle()
    expect(second.update).toHaveBeenCalledWith(false)
  })

  test('Escape does nothing when it is not dismissible', async () => {
    const { screen, update } = await single(
      {
        dismissible: false,
        autohide: false,
      },
      { default: () => h('button', { id: 'inside' }, 'Undo') },
    )
    element(screen.container, '#inside').focus()
    await userEvent.keyboard('{Escape}')
    await settle()
    expect(update).not.toHaveBeenCalled()
  })

  test('focus leaves the toast as it starts leaving, when its origin is gone', async () => {
    // Long enough that the toast is still leaving after two key presses on a loaded machine.
    motion('5s')
    const { screen } = await single({ title: 'Drafts', autohide: false })
    const origin = element(screen.container, '#origin')
    origin.focus()
    await userEvent.keyboard('{Tab}')
    origin.remove()
    await userEvent.keyboard('{Escape}')
    await nextTick()
    // Still fading, so only the component can have moved focus.
    expect(element(screen.container, '.toast').classList.contains('showing')).toBe(true)
    expect(document.activeElement).toBe(document.body)
  })

  test('focus on an SVG inside the toast returns to its origin', async () => {
    const { screen, open } = await single(
      { autohide: false },
      { default: () => h('svg', { id: 'chart', tabindex: '0', width: 10, height: 10 }) },
    )
    const origin = element(screen.container, '#origin')
    origin.focus()
    element(screen.container, '#chart').focus()
    open.value = false
    await nextTick()
    expect(document.activeElement).toBe(origin)
  })

  test('focus leaves the toast when its origin cannot take focus', async () => {
    motion('200ms')
    const { screen, open } = await single({ title: 'Drafts', autohide: false })
    const origin = element(screen.container, '#origin') as HTMLButtonElement
    origin.focus()
    await userEvent.keyboard('{Tab}')
    origin.disabled = true
    open.value = false
    await nextTick()
    expect(element(screen.container, '.toast').contains(document.activeElement)).toBe(false)
  })

  test('a leaving toast ignores hover and focus, so a reopened toast still autohides', async () => {
    motion('200ms')
    const { screen, open } = await single({ title: 'Drafts', delay: 1000 })
    // Park the real cursor off the toast so only the dispatched events below can pause it.
    await userEvent.hover(element(screen.container, '#origin'))
    open.value = false
    await nextTick()
    const leavingToast = element(screen.container, '.toast')
    leavingToast.dispatchEvent(new PointerEvent('pointerenter'))
    element(leavingToast, '.btn-close').focus()
    await expect.poll(() => screen.container.querySelector('.toast'), { timeout: 5000 }).toBeNull()
    open.value = true
    await expect.poll(() => screen.container.querySelector('.toast')).not.toBeNull()
    await expect.poll(() => open.value, { timeout: 4000 }).toBe(false)
  })

  test('reopening mid-leave emits no closed', async () => {
    motion('200ms')
    const { screen, open, closed } = await single({ autohide: false })
    open.value = false
    await nextTick()
    open.value = true
    await expect.poll(() => element(screen.container, '.toast').className).toBe('toast fade show')
    await new Promise((resolve) => setTimeout(resolve, 300))
    expect(closed).not.toHaveBeenCalled()
  })

  test('autohide closes after the delay', async () => {
    fakeTimers()
    const { update } = await single({ delay: 3000 })
    vi.advanceTimersByTime(2999)
    expect(update).not.toHaveBeenCalled()
    vi.advanceTimersByTime(1)
    expect(update).toHaveBeenCalledWith(false)
  })

  test.each([
    [500, 1000],
    [Number.NaN, 5000],
    // Timers wrap above 2^31 - 1 ms and would fire at once.
    [2 ** 40, 2 ** 31 - 1],
    [Number.POSITIVE_INFINITY, 5000],
    [undefined, 5000],
  ])('delay %s closes after %s ms', async (delay, expected) => {
    fakeTimers()
    const { update } = await single(delay === undefined ? {} : { delay })
    vi.advanceTimersByTime(expected - 1)
    expect(update).not.toHaveBeenCalled()
    vi.advanceTimersByTime(1)
    expect(update).toHaveBeenCalledWith(false)
  })

  test('autohide pauses on hover and restarts the full delay on leave', async () => {
    fakeTimers()
    const { screen, update } = await single({ delay: 2000 })
    const toast = element(screen.container, '.toast')
    vi.advanceTimersByTime(1500)
    toast.dispatchEvent(new PointerEvent('pointerenter'))
    await settle()
    vi.advanceTimersByTime(5000)
    expect(update).not.toHaveBeenCalled()
    toast.dispatchEvent(new PointerEvent('pointerleave'))
    await settle()
    vi.advanceTimersByTime(1999)
    expect(update).not.toHaveBeenCalled()
    vi.advanceTimersByTime(1)
    expect(update).toHaveBeenCalledWith(false)
  })

  test('autohide pauses while focus is inside, even after the pointer leaves', async () => {
    fakeTimers()
    const { screen, update } = await single({ delay: 2000, title: 'Drafts' })
    const toast = element(screen.container, '.toast')
    toast.dispatchEvent(new PointerEvent('pointerenter'))
    element(toast, '.btn-close').focus()
    toast.dispatchEvent(new PointerEvent('pointerleave'))
    await settle()
    vi.advanceTimersByTime(5000)
    expect(update).not.toHaveBeenCalled()
    element(screen.container, '#origin').focus()
    await settle()
    vi.advanceTimersByTime(2000)
    expect(update).toHaveBeenCalledWith(false)
  })

  test('autohide off, and turned off or changed while open', async () => {
    fakeTimers()
    const { update, current } = await single({ autohide: false })
    vi.advanceTimersByTime(60_000)
    expect(update).not.toHaveBeenCalled()
    current.value = { delay: 2000 }
    await settle()
    vi.advanceTimersByTime(1000)
    current.value = { delay: 3000 }
    await settle()
    vi.advanceTimersByTime(2999)
    expect(update).not.toHaveBeenCalled()
    // Only autohide changes here, so the delay cannot restart the timer by itself.
    current.value = { delay: 3000, autohide: false }
    await settle()
    expect(vi.getTimerCount()).toBe(0)
    vi.advanceTimersByTime(60_000)
    expect(update).not.toHaveBeenCalled()
    // Turning autohide back on starts a full delay at the current value.
    current.value = { delay: 3000 }
    await settle()
    vi.advanceTimersByTime(2999)
    expect(update).not.toHaveBeenCalled()
    vi.advanceTimersByTime(1)
    expect(update).toHaveBeenCalledWith(false)
  })

  test('a changed delay restarts the timer at the new full delay', async () => {
    fakeTimers()
    const { update, current } = await single({ delay: 2000 })
    vi.advanceTimersByTime(1500)
    current.value = { delay: 4000 }
    await settle()
    vi.advanceTimersByTime(3999)
    expect(update).not.toHaveBeenCalled()
    vi.advanceTimersByTime(1)
    expect(update).toHaveBeenCalledWith(false)
  })

  test('unmounting clears the timer', async () => {
    fakeTimers()
    const { update } = await single({ delay: 2000 })
    cleanup()
    expect(vi.getTimerCount()).toBe(0)
    vi.advanceTimersByTime(5000)
    expect(update).not.toHaveBeenCalled()
  })

  test('a closed toast renders nothing and starts no timer', async () => {
    fakeTimers()
    const update = vi.fn()
    const screen = await render(TToast, { props: { message: 'Saved', open: false, 'onUpdate:open': update } })
    expect(vi.getTimerCount()).toBe(0)
    vi.advanceTimersByTime(60_000)
    expect(screen.container.querySelector('.toast')).toBeNull()
    expect(update).not.toHaveBeenCalled()
  })

  test('the close label follows the locale', async () => {
    const screen = await render({
      setup: () => () =>
        h(TConfigProvider, { locale: { close: 'Schließen', notifications: 'Mitteilungen' } }, () =>
          h(TToastHost, null, () => h(TToast, { message: 'Gespeichert', open: true, autohide: false })),
        ),
    })
    expect(element(screen.container, '.btn-close').getAttribute('aria-label')).toBe('Schließen')
    expect(element(screen.container, '.toast-container').getAttribute('aria-label')).toBe('Mitteilungen')
  })

  describe('host', () => {
    test.each([
      [undefined, 'toast-container position-fixed p-3 bottom-0 end-0'],
      ['top-start', 'toast-container position-fixed p-3 top-0 start-0'],
      ['top-center', 'toast-container position-fixed p-3 top-0 start-50 translate-middle-x'],
      ['top-end', 'toast-container position-fixed p-3 top-0 end-0'],
      ['bottom-start', 'toast-container position-fixed p-3 bottom-0 start-0'],
      ['bottom-center', 'toast-container position-fixed p-3 bottom-0 start-50 translate-middle-x'],
      ['bottom-end', 'toast-container position-fixed p-3 bottom-0 end-0'],
    ] as const)('placement %s', async (placement, expected) => {
      const fixture = hostFixture(placement === undefined ? {} : { placement })
      const screen = await fixture.mount()
      const container = element(screen.container, '.toast-container')
      expect(container.className).toBe(expected)
      expect(container.getAttribute('role')).toBe('region')
      expect(container.getAttribute('aria-label')).toBe('Notifications')
      fixture.api().show({ message: 'Saved', autohide: false })
      await settle()
      expectClassContract(screen.container)
      await expectNoAxeViolations(screen.container)
    })

    test('show renders a toast with its options, in arrival order', async () => {
      const fixture = hostFixture()
      const screen = await fixture.mount()
      const options: ToastOptions = {
        message: 'Upload failed',
        title: 'Files',
        meta: 'now',
        color: 'danger',
        intent: 'alert',
        autohide: false,
      }
      fixture.api().show(options)
      fixture.api().show({ message: 'Second', autohide: false, dismissible: false })
      await settle()
      expect(bodies()).toEqual(['Upload failed', 'Second'])
      const [first, second] = toasts()
      expect(first?.className).toBe('toast fade show toast-danger')
      expect(first?.getAttribute('role')).toBe('alert')
      expect(first?.querySelector('.toast-header small')?.textContent).toBe('now')
      expect(second?.querySelector('button')).toBeNull()
      expect(element(screen.container, '#caller')).toBeTruthy()
    })

    test('only max toasts show; the next waits for one to leave', async () => {
      const fixture = hostFixture({ max: 2 })
      await fixture.mount()
      const handles = ['One', 'Two', 'Three'].map((message) =>
        fixture.api().show({ message, autohide: false }),
      )
      await settle()
      expect(bodies()).toEqual(['One', 'Two'])
      handles[0]?.close()
      await settle()
      expect(bodies()).toEqual(['Two', 'Three'])
      await handles[0]?.closed
    })

    test('a waiting toast shows only after the one before has finished leaving', async () => {
      motion('200ms')
      const fixture = hostFixture({ max: 2 })
      await fixture.mount()
      const handles = ['One', 'Two', 'Three'].map((message) =>
        fixture.api().show({ message, autohide: false }),
      )
      await expect.poll(() => bodies()).toEqual(['One', 'Two'])
      handles[0]?.close()
      await nextTick()
      expect(toasts()[0]?.classList.contains('showing')).toBe(true)
      expect(bodies()).toEqual(['One', 'Two'])
      await expect.poll(() => bodies(), { timeout: 5000 }).toEqual(['Two', 'Three'])
    })

    test('raising max shows waiting toasts at once', async () => {
      const fixture = hostFixture({ max: 1 })
      await fixture.mount()
      for (const message of ['One', 'Two', 'Three']) fixture.api().show({ message, autohide: false })
      await settle()
      expect(bodies()).toEqual(['One'])
      fixture.props.value = { max: 3 }
      await settle()
      expect(bodies()).toEqual(['One', 'Two', 'Three'])
    })

    test('the default max is 3, and a bad max shows one', async () => {
      const fixture = hostFixture()
      await fixture.mount()
      for (const message of ['1', '2', '3', '4']) fixture.api().show({ message, autohide: false })
      await settle()
      expect(bodies()).toEqual(['1', '2', '3'])
      cleanup()
      for (const max of [0, Number.NaN]) {
        const other = hostFixture({ max })
        await other.mount()
        other.api().show({ message: 'a', autohide: false })
        other.api().show({ message: 'b', autohide: false })
        await settle()
        expect(bodies()).toEqual(['a'])
        cleanup()
      }
    })

    test('closing a waiting toast removes it unseen', async () => {
      const fixture = hostFixture({ max: 1 })
      await fixture.mount()
      const first = fixture.api().show({ message: 'One', autohide: false })
      const waiting = fixture.api().show({ message: 'Two', autohide: false })
      fixture.api().show({ message: 'Three', autohide: false })
      waiting.close()
      await waiting.closed
      first.close()
      await first.closed
      await settle()
      expect(bodies()).toEqual(['Three'])
    })

    test('autohide in the host closes and resolves the handle', async () => {
      fakeTimers()
      const fixture = hostFixture()
      await fixture.mount()
      const handle = fixture.api().show({ message: 'Saved', delay: 2000 })
      const resolved = vi.fn()
      void handle.closed.then(resolved)
      await settle()
      vi.advanceTimersByTime(2000)
      await settle()
      expect(toasts()).toEqual([])
      expect(resolved).toHaveBeenCalledOnce()
    })

    test('clear closes every toast and drops the waiting ones', async () => {
      const fixture = hostFixture({ max: 1 })
      await fixture.mount()
      const handles: ToastHandle[] = ['One', 'Two'].map((message) =>
        fixture.api().show({ message, autohide: false }),
      )
      fixture.api().clear()
      await Promise.all(handles.map((handle) => handle.closed))
      await settle()
      expect(toasts()).toEqual([])
    })

    test('clear takes rendered toasts through their leave', async () => {
      motion('200ms')
      const fixture = hostFixture({ max: 1 })
      await fixture.mount()
      const handles: ToastHandle[] = ['One', 'Two'].map((message) =>
        fixture.api().show({ message, autohide: false }),
      )
      await expect.poll(() => bodies()).toEqual(['One'])
      fixture.api().clear()
      await nextTick()
      expect(toasts()[0]?.classList.contains('showing')).toBe(true)
      await Promise.all(handles.map((handle) => handle.closed))
      await settle()
      expect(toasts()).toEqual([])
    })

    test('unmounting the host resolves every handle', async () => {
      const fixture = hostFixture({ max: 1 })
      await fixture.mount()
      const handles = ['One', 'Two'].map((message) => fixture.api().show({ message, autohide: false }))
      await settle()
      fixture.visible.value = false
      await Promise.all(handles.map((handle) => handle.closed))
      const late = fixture.api().show({ message: 'Late' })
      await late.closed
      late.close()
      await settle()
      expect(toasts()).toEqual([])
    })

    test('a press on a toast leaves an open modal open', async () => {
      const open = ref(true)
      const fixture = hostFixture()
      await fixture.mount()
      await render({
        setup: () => () =>
          h(TModal, {
            title: 'Edit',
            open: open.value,
            'onUpdate:open': (value: boolean) => (open.value = value),
          }),
      })
      await expect.poll(() => document.querySelector('.modal.show')).not.toBeNull()
      fixture.api().show({ message: 'Saved', title: 'Drafts', autohide: false })
      await expect.poll(() => toasts().length).toBe(1)
      await userEvent.click(element(document, '.toast-body'))
      await userEvent.click(element(document, '.toast .btn-close'))
      await expect.poll(() => toasts().length).toBe(0)
      expect(open.value).toBe(true)
    })

    test('a second press on a leaving toast leaves the modal open', async () => {
      motion('5s')
      const open = ref(true)
      const fixture = hostFixture()
      await fixture.mount()
      await render({
        setup: () => () =>
          h(TModal, {
            title: 'Edit',
            open: open.value,
            'onUpdate:open': (value: boolean) => (open.value = value),
          }),
      })
      await expect.poll(() => document.querySelector('.modal.show')).not.toBeNull()
      fixture.api().show({ message: 'Saved', title: 'Drafts', autohide: false })
      await expect.poll(() => toasts().length).toBe(1)
      // The leave runs on fake time from here. Vitest moves fake time on while a pointer command waits, so the leave
      // is long enough that the second press still lands inside it on a loaded machine.
      fakeTimers()
      await userEvent.click(element(document, '.toast .btn-close'))
      expect(element(document, '.toast').classList.contains('showing')).toBe(true)
      await userEvent.click(element(document, '.toast-body'))
      expect(element(document, '.toast').classList.contains('showing')).toBe(true)
      // Ends the leave, whose timer waits the transition plus a margin.
      vi.runOnlyPendingTimers()
      await settle()
      vi.useRealTimers()
      await expect.poll(() => toasts().length).toBe(0)
      expect(open.value).toBe(true)
    })

    test.each([true, false])('a press on a toast leaves an open offcanvas open (modal %s)', async (modal) => {
      const open = ref(true)
      const fixture = hostFixture()
      await fixture.mount()
      await render({
        setup: () => () =>
          h(TOffcanvas, {
            title: 'Filters',
            modal,
            open: open.value,
            'onUpdate:open': (value: boolean) => (open.value = value),
          }),
      })
      await expect.poll(() => document.querySelector('.offcanvas.show')).not.toBeNull()
      fixture.api().show({ message: 'Saved', title: 'Drafts', autohide: false })
      await expect.poll(() => toasts().length).toBe(1)
      await userEvent.click(element(document, '.toast-body'))
      await userEvent.click(element(document, '.toast .btn-close'))
      await expect.poll(() => toasts().length).toBe(0)
      expect(open.value).toBe(true)
    })

    test('useToast throws without a host or outside setup', async () => {
      expect(() => useToast()).toThrow('useToast() must be called in setup()')
      let error: unknown
      const Lonely = defineComponent({
        setup() {
          try {
            useToast()
          } catch (caught) {
            error = caught
          }
          return () => null
        },
      })
      await render(Lonely)
      expect(error).toEqual(new Error('useToast() needs a TToastHost ancestor'))
    })
  })
})
