import { afterEach, expect, test, vi } from 'vitest'
import { cleanup, render } from 'vitest-browser-vue'
import { defineComponent, h, nextTick, reactive, ref, type PropType } from 'vue'
import { useTablerWidget } from '../src/widgets/use-tabler-widget'

afterEach(cleanup)

type Config = { nested: { value: number } }

function harness() {
  const calls: unknown[] = []
  const instances = new Map<HTMLElement, Widget>()
  class Widget {
    constructor(
      readonly el: HTMLElement,
      readonly config?: Config,
    ) {}
    static getInstance(el: HTMLElement) {
      return instances.get(el) ?? null
    }
    static getOrCreateInstance(el: HTMLElement, config?: Config) {
      calls.push({ el, config })
      const instance = instances.get(el) ?? new Widget(el, config)
      instances.set(el, instance)
      return instance
    }
    dispose() {
      calls.push(this)
      instances.delete(this.el)
    }
  }
  const originalCreate = Widget.getOrCreateInstance.bind(Widget)
  const create = vi.spyOn(Widget, 'getOrCreateInstance')
  let resolve!: (widget: typeof Widget) => void
  let reject!: (reason: unknown) => void
  const promise = new Promise<typeof Widget>((accept, fail) => {
    resolve = accept
    reject = fail
  })
  const pending = { promise, resolve, reject }
  const load = vi.fn(() => pending.promise)
  const config = ref<Config>({ nested: { value: 1 } })
  const el = ref<HTMLElement | null>(null)
  let state: ReturnType<typeof useTablerWidget<Widget, Config>> | undefined
  const visible = ref(true)
  const tag = ref('div')
  const component = defineComponent({
    props: { config: { type: Object as PropType<Config>, default: undefined } },
    setup(props) {
      state = useTablerWidget(load, el, () => props.config ?? config.value)
      return () => (visible.value ? h(tag.value, { ref: el }) : null)
    },
  })
  return {
    calls,
    visible,
    tag,
    Widget,
    create,
    originalCreate,
    pending,
    load,
    config,
    el,
    component,
    state: () => {
      if (!state) throw new Error('Harness has not mounted')
      return state
    },
  }
}

test('creates once after loading with the mounted element and current config', async () => {
  const probe = harness()
  expect(probe.load).not.toHaveBeenCalled()
  await render(probe.component)
  expect(probe.create).not.toHaveBeenCalled()
  probe.pending.resolve(probe.Widget)
  await expect.poll(() => probe.state().instance.value).toBeInstanceOf(probe.Widget)
  expect(probe.create).toHaveBeenCalledExactlyOnceWith(probe.el.value, probe.config.value)
  expect(probe.state().instance.value).toBe(probe.create.mock.results[0]?.value)
  expect(probe.load).toHaveBeenCalledTimes(1)
})

test('unmount while loading creates and disposes nothing', async () => {
  const probe = harness()
  const view = await render(probe.component)
  await view.unmount()
  // A ref the caller still holds must not revive a widget after unmount.
  probe.el.value = document.createElement('div')
  probe.pending.resolve(probe.Widget)
  await probe.pending.promise
  await nextTick()
  expect(probe.calls).toEqual([])
  expect(probe.state().instance.value).toBeNull()
  expect(probe.state().error.value).toBeUndefined()
})

test('config change disposes before recreating without loading again', async () => {
  const probe = harness()
  await render(probe.component)
  probe.pending.resolve(probe.Widget)
  await expect.poll(() => probe.create.mock.calls.length).toBe(1)
  const old = probe.state().instance.value
  const initial = probe.config.value
  probe.config.value = { nested: { value: 2 } }
  await nextTick()
  expect(probe.calls).toEqual([
    { el: probe.el.value, config: initial },
    old,
    { el: probe.el.value, config: probe.config.value },
  ])
  expect(probe.state().instance.value).not.toBe(old)
  expect(probe.load).toHaveBeenCalledTimes(1)
})

test('pending config changes use only the latest config', async () => {
  const probe = harness()
  await render(probe.component)
  probe.config.value = { nested: { value: 2 } }
  await nextTick()
  expect(probe.calls).toEqual([])
  probe.pending.resolve(probe.Widget)
  await expect.poll(() => probe.create.mock.calls.length).toBe(1)
  expect(probe.create).toHaveBeenCalledExactlyOnceWith(probe.el.value, probe.config.value)
  expect(probe.load).toHaveBeenCalledTimes(1)
})

test('deep reactive config mutation recreates', async () => {
  const probe = harness()
  const config = reactive({ nested: { value: 1 } })
  probe.config.value = config
  await render(probe.component)
  probe.pending.resolve(probe.Widget)
  await expect.poll(() => probe.create.mock.calls.length).toBe(1)
  const old = probe.state().instance.value
  config.nested.value = 2
  await nextTick()
  expect(probe.calls[1]).toBe(old)
  expect(probe.create).toHaveBeenCalledTimes(2)
  expect(probe.create).toHaveBeenLastCalledWith(probe.el.value, config)
})

test('unmount disposes the live instance once and clears it', async () => {
  const probe = harness()
  const view = await render(probe.component)
  probe.pending.resolve(probe.Widget)
  await expect.poll(() => probe.create.mock.calls.length).toBe(1)
  const instance = probe.state().instance.value
  await view.unmount()
  expect(probe.calls).toEqual([{ el: probe.create.mock.calls[0]?.[0], config: probe.config.value }, instance])
  expect(probe.state().instance.value).toBeNull()
})

test('load rejection is recorded without an unhandled rejection', async () => {
  const probe = harness()
  const reason = new Error('Load failed')
  const unhandled = vi.fn()
  window.addEventListener('unhandledrejection', unhandled)
  try {
    await render(probe.component)
    probe.pending.reject(reason)
    await expect.poll(() => probe.state().error.value).toBe(reason)
    // Cross an event-loop turn so the browser can deliver an unhandled rejection.
    await new Promise<void>((resolve) => window.setTimeout(resolve, 0))
    expect(unhandled).not.toHaveBeenCalled()
    expect(probe.state().instance.value).toBeNull()
    expect(probe.calls).toEqual([])
  } finally {
    window.removeEventListener('unhandledrejection', unhandled)
  }
})

test('creation failure is recorded and a successful config recreate clears it', async () => {
  const probe = harness()
  const reason = new Error('Creation failed')
  probe.create.mockImplementationOnce(() => {
    throw reason
  })
  await render(probe.component)
  probe.pending.resolve(probe.Widget)
  await expect.poll(() => probe.state().error.value).toBe(reason)
  expect(probe.state().instance.value).toBeNull()
  probe.config.value = { nested: { value: 2 } }
  await nextTick()
  expect(probe.state().instance.value).toBeInstanceOf(probe.Widget)
  expect(probe.state().error.value).toBeUndefined()
  expect(probe.load).toHaveBeenCalledTimes(1)
})

test('a loaded class with no element creates nothing', async () => {
  const probe = harness()
  await render(probe.component)
  probe.el.value = null
  probe.pending.resolve(probe.Widget)
  await probe.pending.promise
  probe.config.value = { nested: { value: 2 } }
  await nextTick()
  expect(probe.calls).toEqual([])
  expect(probe.state().instance.value).toBeNull()
})

test('a half-built registered instance is disposed before retrying with new config', async () => {
  const probe = harness()
  const reason = new Error('Calendar init failed')
  const create = probe.originalCreate
  let halfBuilt: InstanceType<typeof probe.Widget> | undefined
  probe.create.mockImplementationOnce((el, config) => {
    halfBuilt = create(el, config)
    throw reason
  })
  await render(probe.component)
  probe.pending.resolve(probe.Widget)
  await expect.poll(() => probe.state().error.value).toBe(reason)
  expect(probe.calls[1]).toBe(halfBuilt)
  const element = probe.el.value
  if (!element) throw new Error('Missing element')
  expect(probe.Widget.getInstance(element)).toBeNull()
  probe.config.value = { nested: { value: 2 } }
  await nextTick()
  expect(probe.state().instance.value).not.toBe(halfBuilt)
  expect(probe.state().instance.value?.config).toEqual({ nested: { value: 2 } })
  expect(probe.state().error.value).toBeUndefined()
})

test('half-built disposal failure preserves the creation error', async () => {
  const probe = harness()
  const reason = new Error('Calendar init failed')
  const create = probe.originalCreate
  probe.create.mockImplementationOnce((el, config) => {
    const instance = create(el, config)
    vi.spyOn(instance, 'dispose').mockImplementationOnce(() => {
      throw new Error('Dispose failed')
    })
    throw reason
  })
  await render(probe.component)
  probe.pending.resolve(probe.Widget)
  await expect.poll(() => probe.state().error.value).toBe(reason)
  expect(probe.state().instance.value).toBeNull()
})

test('throwing disposal clears the ref and the next config change creates afresh', async () => {
  const probe = harness()
  const errors: unknown[] = []
  const view = await render(probe.component, {
    global: { config: { errorHandler: (error) => errors.push(error) } },
  })
  probe.pending.resolve(probe.Widget)
  await expect.poll(() => probe.create.mock.calls.length).toBe(1)
  const old = probe.state().instance.value
  if (!old) throw new Error('Missing live instance')
  const reason = new Error('Dispose failed')
  const teardown = old.dispose.bind(old)
  const dispose = vi.spyOn(old, 'dispose').mockImplementationOnce(() => {
    teardown()
    throw reason
  })
  probe.config.value = { nested: { value: 2 } }
  await nextTick()
  expect(errors).toEqual([reason])
  expect(probe.state().instance.value).toBeNull()
  probe.config.value = { nested: { value: 3 } }
  await nextTick()
  expect(errors).toEqual([reason])
  expect(dispose).toHaveBeenCalledTimes(1)
  expect(probe.state().instance.value?.config).toEqual({ nested: { value: 3 } })
  await view.unmount()
})

test('equal inline parent configs keep the instance; a nested change recreates it', async () => {
  const probe = harness()
  const renders = ref(0)
  await render({
    render: () =>
      h(probe.component, {
        config: { nested: { value: probe.config.value.nested.value } },
        title: String(renders.value),
      }),
  })
  probe.pending.resolve(probe.Widget)
  await expect.poll(() => probe.create.mock.calls.length).toBe(1)
  const old = probe.state().instance.value
  renders.value++
  await nextTick()
  expect(probe.create).toHaveBeenCalledTimes(1)
  expect(probe.calls).toHaveLength(1)
  expect(probe.state().instance.value).toBe(old)
  probe.config.value.nested.value = 2
  await nextTick()
  expect(probe.calls[1]).toBe(old)
  expect(probe.create).toHaveBeenCalledTimes(2)
})

test('an element appearing after loading creates a widget', async () => {
  const probe = harness()
  probe.visible.value = false
  await render(probe.component)
  probe.pending.resolve(probe.Widget)
  await probe.pending.promise
  await nextTick()
  expect(probe.create).not.toHaveBeenCalled()
  probe.visible.value = true
  await nextTick()
  expect(probe.create).toHaveBeenCalledExactlyOnceWith(probe.el.value, probe.config.value)
})

test('replacing the element disposes the old instance and creates on the new element', async () => {
  const probe = harness()
  await render(probe.component)
  probe.pending.resolve(probe.Widget)
  await expect.poll(() => probe.create.mock.calls.length).toBe(1)
  const old = probe.state().instance.value
  const oldElement = probe.el.value
  probe.tag.value = 'span'
  await nextTick()
  expect(probe.el.value).not.toBe(oldElement)
  expect(probe.calls[1]).toBe(old)
  expect(probe.create).toHaveBeenCalledTimes(2)
  expect(probe.create).toHaveBeenLastCalledWith(probe.el.value, probe.config.value)
})

test('unmount clears the reference even when disposal throws', async () => {
  const probe = harness()
  const errors: unknown[] = []
  const view = await render(probe.component, {
    global: { config: { errorHandler: (error) => errors.push(error) } },
  })
  probe.pending.resolve(probe.Widget)
  await expect.poll(() => probe.create.mock.calls.length).toBe(1)
  const instance = probe.state().instance.value
  if (!instance) throw new Error('Missing live instance')
  const reason = new Error('Dispose failed')
  vi.spyOn(instance, 'dispose').mockImplementationOnce(() => {
    throw reason
  })
  await view.unmount()
  expect(errors).toEqual([reason])
  expect(probe.state().instance.value).toBeNull()
})

test('after a creation failure an equal config does not retry; a changed config does', async () => {
  const probe = harness()
  const reason = new Error('Creation failed')
  probe.create.mockImplementationOnce(() => {
    throw reason
  })
  await render(probe.component)
  probe.pending.resolve(probe.Widget)
  await expect.poll(() => probe.state().error.value).toBe(reason)
  probe.config.value = { nested: { value: 1 } }
  await nextTick()
  expect(probe.create).toHaveBeenCalledTimes(1)
  expect(probe.state().error.value).toBe(reason)
  probe.config.value = { nested: { value: 2 } }
  await nextTick()
  expect(probe.create).toHaveBeenCalledTimes(2)
  expect(probe.state().instance.value).toBeInstanceOf(probe.Widget)
})

test('a cyclic config compares and snapshots without overflowing', async () => {
  const probe = harness()
  function cyclic(value: number): Config {
    const config: Config & { self?: unknown; list?: unknown[] } = { nested: { value } }
    config.self = config
    config.list = [config]
    return config
  }
  probe.config.value = cyclic(1)
  await render(probe.component)
  probe.pending.resolve(probe.Widget)
  await expect.poll(() => probe.state().instance.value).toBeInstanceOf(probe.Widget)
  probe.config.value = cyclic(1)
  await nextTick()
  expect(probe.create).toHaveBeenCalledTimes(1)
  expect(probe.state().error.value).toBeUndefined()
  probe.config.value = cyclic(2)
  await nextTick()
  expect(probe.create).toHaveBeenCalledTimes(2)
})

test('after a creation failure, losing the element clears the error and getting it back retries', async () => {
  const probe = harness()
  const reason = new Error('Creation failed')
  probe.create.mockImplementationOnce(() => {
    throw reason
  })
  await render(probe.component)
  probe.pending.resolve(probe.Widget)
  await expect.poll(() => probe.state().error.value).toBe(reason)
  const element = probe.el.value
  probe.el.value = null
  await nextTick()
  expect(probe.state().error.value).toBeUndefined()
  probe.el.value = element
  await nextTick()
  expect(probe.create).toHaveBeenCalledTimes(2)
  expect(probe.state().instance.value).toBeInstanceOf(probe.Widget)
})

test('a config with an own __proto__ key compares equal to an equal copy', async () => {
  const probe = harness()
  const parsed = () => JSON.parse('{"nested":{"value":1},"__proto__":{"x":1}}') as Config
  probe.config.value = parsed()
  await render(probe.component)
  probe.pending.resolve(probe.Widget)
  await expect.poll(() => probe.state().instance.value).toBeInstanceOf(probe.Widget)
  probe.config.value = parsed()
  await nextTick()
  expect(probe.create).toHaveBeenCalledTimes(1)
})

test('an instance of another class already on the element is disposed before creating', async () => {
  const probe = harness()
  await render(probe.component)
  const element = probe.el.value
  if (!element) throw new Error('Missing element')
  // As Tabler's own page scan leaves a base-class instance on matching markup when the chunk first loads.
  const foreign = { dispose: vi.fn() }
  probe.create.mockImplementationOnce((el, config) => {
    probe.create.mockImplementation(probe.originalCreate)
    return el === element && foreign.dispose.mock.calls.length === 0
      ? (foreign as unknown as InstanceType<typeof probe.Widget>)
      : probe.originalCreate(el, config)
  })
  vi.spyOn(probe.Widget, 'getInstance').mockImplementation((el) =>
    foreign.dispose.mock.calls.length === 0 && el === element ? (foreign as never) : null,
  )
  probe.pending.resolve(probe.Widget)
  await expect.poll(() => probe.state().instance.value).toBeInstanceOf(probe.Widget)
  expect(foreign.dispose).toHaveBeenCalledOnce()
})

test('an instance of the same class already on the element is replaced with one on the current config', async () => {
  const probe = harness()
  await render(probe.component)
  const element = probe.el.value
  if (!element) throw new Error('Missing element')
  // As Tabler's page scan leaves one, with the page's options, when the chunk first loads.
  const scanned = probe.originalCreate(element, { nested: { value: 99 } })
  probe.pending.resolve(probe.Widget)
  await expect.poll(() => probe.state().instance.value).toBeInstanceOf(probe.Widget)
  expect(probe.state().instance.value).not.toBe(scanned)
  expect(probe.state().instance.value?.config).toEqual({ nested: { value: 1 } })
})

test('beforeCreate prepares the element after any old instance is disposed and before each create', async () => {
  const order: string[] = []
  const instances = new Map<HTMLElement, { dispose(): void }>()
  const Widget = {
    prototype: { dispose() {} },
    getInstance: (el: HTMLElement) => instances.get(el) ?? null,
    getOrCreateInstance(el: HTMLElement, config?: { n: number }) {
      order.push(`create ${String(config?.n)} with "${el.textContent}"`)
      const instance = {
        dispose() {
          order.push(`dispose ${String(config?.n)}`)
          el.textContent = 'disposed'
          instances.delete(el)
        },
      }
      instances.set(el, instance)
      return instance
    },
  }
  const el = ref<HTMLElement | null>(null)
  const n = ref(1)
  // A plain options object: the harness above is this file's one `defineComponent`.
  const component = {
    setup() {
      useTablerWidget(
        () => Promise.resolve(Widget),
        el,
        () => ({ n: n.value }),
        {
          beforeCreate(element, config) {
            order.push(`prepare ${String(config.n)}`)
            element.textContent = `ready ${String(config.n)}`
          },
        },
      )
      return () => h('span', { ref: el })
    },
  }
  await render(component)
  await expect.poll(() => order).toEqual(['prepare 1', 'create 1 with "ready 1"'])
  n.value = 2
  await expect.poll(() => order.length).toBe(5)
  expect(order.slice(2)).toEqual(['dispose 1', 'prepare 2', 'create 2 with "ready 2"'])
})
