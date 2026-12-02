import { cdp, userEvent } from 'vitest/browser'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { cleanup, render } from 'vitest-browser-vue'
import { defineComponent, effectScope, h, nextTick, ref, type Ref } from 'vue'
import { useConfetti, type ConfettiOptions, type UseConfettiReturn } from '../src/index'
import { loadConfetti } from '../src/widgets/confetti'
import { expectNoAxeViolations } from './support/axe'
import { bodyChildren, expectWidgetReleased } from './support/widget-lifecycle'

// Fast pieces and a short pour, so a burst settles within a test.
const quick: ConfettiOptions = { count: 12, duration: 120, speed: 20 }

const canvas = () => document.body.querySelector<HTMLCanvasElement>(':scope > canvas.confetti-canvas')

async function renderConfetti(
  options: ConfettiOptions | Ref<ConfettiOptions> | (() => ConfettiOptions) = quick,
) {
  let api: UseConfettiReturn | undefined
  const screen = await render(
    defineComponent({
      setup() {
        api = useConfetti(options)
        return () =>
          h('button', { type: 'button', class: 'btn', onClick: () => void api?.burst() }, 'Celebrate')
      },
    }),
  )
  if (!api) throw new Error('Missing confetti')
  const button = screen.container.querySelector('button')
  if (!button) throw new Error('Missing button')
  return { screen, api, button, root: screen.container }
}

async function spied() {
  const Confetti = await loadConfetti()
  const create = vi.spyOn(Confetti, 'getOrCreateInstance')
  const element = () => {
    const target = create.mock.calls.at(-1)?.[0]
    if (!target) throw new Error('No instance was created')
    return target
  }
  return { Confetti, create, element }
}

// Records each confetti canvas added to the page, so a burst that lands before a poll is still seen.
function watchCanvas(): { added: HTMLCanvasElement[]; done: () => void } {
  const added: HTMLCanvasElement[] = []
  const observer = new MutationObserver((records) => {
    for (const record of records)
      for (const node of record.addedNodes)
        if (node instanceof HTMLCanvasElement && node.classList.contains('confetti-canvas')) added.push(node)
  })
  observer.observe(document.body, { childList: true })
  return {
    added,
    done: () => {
      observer.disconnect()
    },
  }
}

async function landed() {
  await expect.poll(canvas, { timeout: 4000 }).toBeNull()
}

function themed(name: string, body: () => void): void {
  describe.each(['light', 'dark'])(`%s ${name}`, (theme) => {
    beforeEach(() => {
      document.documentElement.setAttribute('data-bs-theme', theme)
    })
    afterEach(async () => {
      cleanup()
      vi.restoreAllMocks()
      document.documentElement.removeAttribute('data-bs-theme')
      await landed()
    })
    body()
  })
}

themed('confetti', () => {
  test('a press pours confetti over the page on a hidden canvas, which leaves once the pieces land', async () => {
    const watch = watchCanvas()
    const { root, button } = await renderConfetti({ ...quick, duration: 600 })
    await userEvent.click(button)
    await expect.poll(() => watch.added.length).toBe(1)
    const [stage] = watch.added
    expect(stage?.getAttribute('aria-hidden')).toBe('true')
    expect(stage?.style.pointerEvents).toBe('none')
    await expectNoAxeViolations(root)
    await landed()
    expect(stage?.isConnected).toBe(false)
    watch.done()
  })

  test('Enter on the button bursts from the keyboard', async () => {
    const watch = watchCanvas()
    const { button } = await renderConfetti()
    button.focus()
    await userEvent.keyboard('{Enter}')
    await expect.poll(() => watch.added.length).toBe(1)
    watch.done()
  })

  test('draws nothing when the user prefers reduced motion', async () => {
    const session = cdp()
    await session.send('Emulation.setEmulatedMedia', {
      features: [{ name: 'prefers-reduced-motion', value: 'reduce' }],
    })
    try {
      const { create } = await spied()
      const { api } = await renderConfetti()
      await api.burst()
      expect(create).toHaveBeenCalledOnce()
      await new Promise((resolve) => requestAnimationFrame(resolve))
      expect(canvas()).toBeNull()
    } finally {
      await session.send('Emulation.setEmulatedMedia', { features: [] })
    }
  })

  test('passes its options to Tabler, keeps the instance for equal options and recreates it for new ones', async () => {
    const { Confetti, create, element } = await spied()
    const options = ref<ConfettiOptions>({ ...quick, colors: ['#d63939'] })
    const { api } = await renderConfetti(options)
    await api.burst()
    expect(create).toHaveBeenCalledExactlyOnceWith(element(), {
      count: 12,
      duration: 120,
      speed: 20,
      colors: ['#d63939'],
    })
    const first = Confetti.getInstance(element())
    options.value = { ...quick, colors: ['#d63939'] }
    await nextTick()
    await api.burst()
    expect(create).toHaveBeenCalledOnce()
    options.value = { ...quick, count: 3 }
    await nextTick()
    await api.burst()
    expect(create).toHaveBeenCalledTimes(2)
    expect(create).toHaveBeenLastCalledWith(element(), { count: 3, duration: 120, speed: 20 })
    expect(Confetti.getInstance(element())).not.toBe(first)
  })

  test('keeps each number within its bounds and leaves out one that is not a number', async () => {
    const { Confetti, create, element } = await spied()
    vi.spyOn(Confetti.prototype, 'burst').mockImplementation(() => undefined)
    const options = ref<ConfettiOptions>({
      count: Infinity,
      duration: Number.NaN,
      decay: 50,
      fade: -1,
      speed: 0,
    })
    const { api } = await renderConfetti(options)
    await api.burst()
    expect(create).toHaveBeenCalledExactlyOnceWith(element(), { count: 1000, decay: 20, fade: 0, speed: 0.1 })
    options.value = { count: -Infinity, duration: 1, decay: 0, fade: 2, speed: 99 }
    await nextTick()
    await api.burst()
    expect(create).toHaveBeenLastCalledWith(element(), {
      count: 1,
      duration: 100,
      decay: 0.1,
      fade: 0.9,
      speed: 20,
    })
    options.value = { duration: Infinity }
    await nextTick()
    await api.burst()
    expect(create).toHaveBeenLastCalledWith(element(), { duration: 10_000 })
  })

  test('a burst that works again after a failed read clears error, and a viewport with no height draws nothing', async () => {
    let broken = false
    const reason = new Error('no options')
    const { api } = await renderConfetti((): ConfettiOptions => {
      if (broken) throw reason
      return quick
    })
    await api.burst()
    broken = true
    await api.burst()
    expect(api.error.value).toBe(reason)
    broken = false
    await api.burst()
    expect(api.error.value).toBeUndefined()
    await landed()
    vi.spyOn(window, 'innerHeight', 'get').mockReturnValue(0)
    await api.burst()
    expect(canvas()).toBeNull()
  })

  test('a burst whose options cannot be read sets error and still resolves', async () => {
    const reason = new Error('no options')
    const { api } = await renderConfetti((): ConfettiOptions => {
      throw reason
    })
    await expect(api.burst()).resolves.toBeUndefined()
    expect(api.error.value).toBe(reason)
    expect(canvas()).toBeNull()
  })

  test('stop ends the pour, so the canvas leaves long before the pour would have', async () => {
    const { api } = await renderConfetti({ count: 400, duration: 10_000, speed: 20 })
    await api.burst()
    await expect.poll(canvas).not.toBeNull()
    api.stop()
    await landed()
  })

  test('the end of its scope leaves no instance and, once the pieces land, nothing on the page', async () => {
    const before = bodyChildren()
    const { Confetti, element } = await spied()
    // Slow enough that pieces are still in the air a few frames in.
    const { screen, api } = await renderConfetti({ count: 40, duration: 400, speed: 5 })
    await api.burst()
    const target = element()
    expect(Confetti.getInstance(target)).not.toBeNull()
    // Let a few frames pour pieces, so some are in the air when the scope ends.
    for (let frame = 0; frame < 3; frame += 1) await new Promise((resolve) => requestAnimationFrame(resolve))
    const stage = canvas()
    await screen.unmount()
    expect(Confetti.getInstance(target)).toBeNull()
    // Tabler removes the canvas only from a frame, so let a few run before checking it is still there.
    for (let frame = 0; frame < 4; frame += 1) await new Promise((resolve) => requestAnimationFrame(resolve))
    expect(stage?.isConnected, 'pieces already falling still land').toBe(true)
    await landed()
    expectWidgetReleased(Confetti, target, before, screen.container)
    await api.burst()
    expect(canvas()).toBeNull()
  })

  test('works in an effect scope outside a component and stops with it', async () => {
    const { Confetti, create, element } = await spied()
    const scope = effectScope()
    const api = scope.run(() => useConfetti(quick))
    if (!api) throw new Error('Missing confetti')
    await api.burst()
    const target = element()
    expect(Confetti.getInstance(target)).not.toBeNull()
    scope.stop()
    expect(Confetti.getInstance(target)).toBeNull()
    await api.burst()
    expect(create).toHaveBeenCalledOnce()
  })

  test('a scope that ends while the chunk loads creates nothing', async () => {
    const { create } = await spied()
    const scope = effectScope()
    const api = scope.run(() => useConfetti(quick))
    if (!api) throw new Error('Missing confetti')
    const pending = api.burst()
    scope.stop()
    await pending
    expect(create).not.toHaveBeenCalled()
    expect(canvas()).toBeNull()
  })

  test('a widget that throws while starting sets error, writes nothing to the console and retries only for new options', async () => {
    const log = vi.spyOn(console, 'error')
    const { create } = await spied()
    const reason = new Error('create failed')
    create.mockImplementationOnce(() => {
      throw reason
    })
    const options = ref<ConfettiOptions>(quick)
    const { api } = await renderConfetti(options)
    await api.burst()
    expect(api.error.value).toBe(reason)
    expect(canvas()).toBeNull()
    await api.burst()
    expect(create).toHaveBeenCalledOnce()
    options.value = { ...quick, count: 4 }
    await nextTick()
    await api.burst()
    expect(create).toHaveBeenCalledTimes(2)
    expect(api.error.value).toBeUndefined()
    expect(canvas()).not.toBeNull()
    expect(log).not.toHaveBeenCalled()
  })
})
