import { afterEach, expect, test, vi } from 'vitest'
import { cleanup, render } from 'vitest-browser-vue'
import { h, nextTick, ref, type ComputedRef } from 'vue'
import { provideOverlayLayer, useOverlayLayer } from '../src/layer/layer'
import { useOverlayTransition } from '../src/layer/hooks'
import { afterTransition } from '../src/layer/transition'

afterEach(() => {
  cleanup()
  vi.useRealTimers()
})

test('completes a zero transition synchronously', () => {
  const element = document.createElement('div')
  document.body.append(element)
  try {
    const done = vi.fn()
    afterTransition([element], done)
    expect(done).toHaveBeenCalledOnce()
  } finally {
    element.remove()
  }
})

test('waits for the longest duration plus delay and margin, and supports cancellation', () => {
  vi.useFakeTimers()
  const first = document.createElement('div')
  const second = document.createElement('div')
  first.style.transition = 'opacity 0.1s 0.05s'
  second.style.transition = 'transform 0.2s'
  document.body.append(first, second)
  try {
    const done = vi.fn()
    afterTransition([first, second], done)
    vi.advanceTimersByTime(204)
    expect(done).not.toHaveBeenCalled()
    vi.advanceTimersByTime(1)
    expect(done).toHaveBeenCalledOnce()
    const cancelled = vi.fn()
    const cancel = afterTransition([first, second], cancelled)
    cancel()
    vi.runAllTimers()
    expect(cancelled).not.toHaveBeenCalled()
  } finally {
    first.remove()
    second.remove()
  }
})

test('repeats a single delay across comma-separated computed durations', () => {
  vi.useFakeTimers()
  const element = document.createElement('div')
  element.style.transitionProperty = 'opacity, transform'
  element.style.transitionDuration = '100ms, 200ms'
  element.style.transitionDelay = '50ms'
  document.body.append(element)
  try {
    const done = vi.fn()
    afterTransition([element], done)
    vi.advanceTimersByTime(254)
    expect(done).not.toHaveBeenCalled()
    vi.advanceTimersByTime(1)
    expect(done).toHaveBeenCalledOnce()
  } finally {
    element.remove()
  }
})

test('uses body without a provider and reacts to a provided element becoming null', async () => {
  const element = ref<HTMLElement | null>(document.createElement('div'))
  let observed: ComputedRef<HTMLElement | 'body'> | undefined
  const probe = {
    setup() {
      const layer = useOverlayLayer()
      observed = layer
      return () => h('output', layer.value === 'body' ? 'body' : 'element')
    },
  }
  const plain = await render(probe)
  expect(plain.container.textContent).toBe('body')
  await plain.unmount()
  const provider = {
    setup() {
      provideOverlayLayer(element)
      return () => h(probe)
    },
  }
  const provided = await render(provider)
  expect(provided.container.textContent).toBe('element')
  expect(observed?.value).toBe(element.value)
  element.value = null
  await nextTick()
  expect(provided.container.textContent).toBe('body')
})

function transitionProbe() {
  let hooks: ReturnType<typeof useOverlayTransition> | undefined
  const component = {
    setup() {
      hooks = useOverlayTransition()
      return () => h('span')
    },
  }
  return {
    component,
    hooks: () => {
      if (!hooks) throw new Error('Probe not mounted')
      return hooks
    },
  }
}

test('unmount clears the leave timer and finishes exactly once', async () => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
  const probe = transitionProbe()
  const screen = await render(probe.component)
  const element = document.createElement('div')
  element.style.transition = 'opacity 300ms'
  document.body.append(element)
  try {
    const done = vi.fn()
    probe.hooks().leave(element, done)
    expect(vi.getTimerCount()).toBe(1)
    expect(done).not.toHaveBeenCalled()
    await screen.unmount()
    expect(vi.getTimerCount()).toBe(0)
    expect(done).toHaveBeenCalledOnce()
    vi.runAllTimers()
    expect(done).toHaveBeenCalledOnce()
  } finally {
    element.remove()
  }
})

test.each([false, true])(
  'keeps every pending follower and cancels only its own registration: %s',
  async (cancelFirst) => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
    const probe = transitionProbe()
    await render(probe.component)
    const element = document.createElement('div')
    element.style.transition = 'opacity 300ms'
    document.body.append(element)
    try {
      const done = vi.fn()
      const first = vi.fn()
      const second = vi.fn()
      probe.hooks().leave(element, done)
      const cancel = probe.hooks().whenFinished(first)
      probe.hooks().whenFinished(second)
      expect(first).not.toHaveBeenCalled()
      expect(second).not.toHaveBeenCalled()
      if (cancelFirst) cancel()
      vi.advanceTimersByTime(305)
      expect(done).toHaveBeenCalledOnce()
      expect(first).toHaveBeenCalledTimes(cancelFirst ? 0 : 1)
      expect(second).toHaveBeenCalledOnce()
      probe.hooks().cancelled()
      expect(second).toHaveBeenCalledOnce()
      const immediate = vi.fn()
      probe.hooks().whenFinished(immediate)
      expect(immediate).toHaveBeenCalledOnce()
    } finally {
      element.remove()
    }
  },
)
