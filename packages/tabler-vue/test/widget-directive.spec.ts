import { afterEach, expect, test, vi } from 'vitest'
import { cleanup, render } from 'vitest-browser-vue'
import { defineComponent, h, nextTick, ref, withDirectives } from 'vue'
import { createWidgetDirective } from '../src/widgets/widget-directive'

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

type Config = { nested: { value: number } }
type Value = number | null | undefined

function harness(initial: Value = 1) {
  const calls: unknown[] = []
  const instances = new Map<HTMLElement, Widget>()
  class Widget {
    updates = 0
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
  const create = vi.spyOn(Widget, 'getOrCreateInstance')
  let resolve!: (widget: typeof Widget) => void
  let reject!: (reason: unknown) => void
  const promise = new Promise<typeof Widget>((accept, fail) => {
    resolve = accept
    reject = fail
  })
  const load = vi.fn(() => promise)
  const updated = vi.fn((instance: Widget) => {
    instance.updates += 1
  })
  const directive = createWidgetDirective<HTMLElement, Widget, Config, Value>({
    load,
    config: (value) => (value === null ? null : { nested: { value: value ?? 0 } }),
    updated,
  })
  const value = ref<Value>(initial)
  const text = ref('a')
  const visible = ref(true)
  const errors: unknown[] = []
  const component = defineComponent({
    setup() {
      return () =>
        visible.value
          ? withDirectives(
              h('div', { onLoadError: (event: CustomEvent) => errors.push(event.detail) }, text.value),
              [[directive, value.value]],
            )
          : null
    },
  })
  return {
    calls,
    instances,
    Widget,
    create,
    resolve,
    reject,
    load,
    updated,
    value,
    text,
    visible,
    errors,
    component,
  }
}

function element(root: ParentNode): HTMLElement {
  const found = root.querySelector('div')
  if (!found) throw new Error('Missing element')
  return found
}

test('creates once after loading, on its element, with the config of the current value', async () => {
  const probe = harness()
  const { container } = await render(probe.component)
  expect(probe.load).toHaveBeenCalledOnce()
  expect(probe.create).not.toHaveBeenCalled()
  probe.value.value = 2
  await nextTick()
  probe.resolve(probe.Widget)
  await expect.poll(() => probe.Widget.getInstance(element(container))).toBeInstanceOf(probe.Widget)
  expect(probe.create).toHaveBeenCalledExactlyOnceWith(element(container), { nested: { value: 2 } })
})

test('an unmount while loading creates nothing', async () => {
  const probe = harness()
  const view = await render(probe.component)
  const el = element(view.container)
  await view.unmount()
  probe.resolve(probe.Widget)
  await new Promise((resolve) => setTimeout(resolve, 20))
  expect(probe.create).not.toHaveBeenCalled()
  expect(probe.Widget.getInstance(el)).toBeNull()
})

test('a host update calls the updated hook with the live instance, and an equal config keeps it', async () => {
  const probe = harness()
  const { container } = await render(probe.component)
  probe.resolve(probe.Widget)
  await expect.poll(() => probe.Widget.getInstance(element(container))).not.toBeNull()
  const live = probe.Widget.getInstance(element(container))
  probe.text.value = 'b'
  await nextTick()
  expect(probe.updated).toHaveBeenCalledExactlyOnceWith(live, element(container))
  expect(probe.create).toHaveBeenCalledOnce()
  expect(probe.Widget.getInstance(element(container))).toBe(live)
})

test('a value whose config differs disposes the old instance before creating the new one', async () => {
  const probe = harness()
  const { container } = await render(probe.component)
  probe.resolve(probe.Widget)
  await expect.poll(() => probe.Widget.getInstance(element(container))).not.toBeNull()
  const first = probe.Widget.getInstance(element(container))
  probe.value.value = 3
  await nextTick()
  const second = probe.Widget.getInstance(element(container))
  expect(second).not.toBe(first)
  expect(probe.calls.slice(1)).toEqual([first, { el: element(container), config: { nested: { value: 3 } } }])
  expect(probe.updated).toHaveBeenLastCalledWith(second, element(container))
})

test('a null config leaves the element without a widget until a config comes back', async () => {
  const probe = harness(null)
  const { container } = await render(probe.component)
  probe.resolve(probe.Widget)
  await new Promise((resolve) => setTimeout(resolve, 20))
  expect(probe.create).not.toHaveBeenCalled()
  probe.value.value = 1
  await nextTick()
  const live = probe.Widget.getInstance(element(container))
  expect(live).toBeInstanceOf(probe.Widget)
  probe.value.value = null
  await nextTick()
  expect(probe.Widget.getInstance(element(container))).toBeNull()
  expect(probe.calls.at(-1)).toBe(live)
  expect(probe.updated).toHaveBeenCalledTimes(1)
})

test('an instance already on the element (a page scan) is disposed before creating', async () => {
  const probe = harness()
  const { container } = await render(probe.component)
  const el = element(container)
  const scanned = new probe.Widget(el, { nested: { value: 99 } })
  probe.instances.set(el, scanned)
  probe.resolve(probe.Widget)
  await expect.poll(() => probe.Widget.getInstance(el)).not.toBe(scanned)
  expect(probe.calls[0]).toBe(scanned)
  expect(probe.Widget.getInstance(el)?.config).toEqual({ nested: { value: 1 } })
})

test('unmount disposes the instance and leaves none registered', async () => {
  const probe = harness()
  const view = await render(probe.component)
  const el = element(view.container)
  probe.resolve(probe.Widget)
  await expect.poll(() => probe.Widget.getInstance(el)).not.toBeNull()
  const live = probe.Widget.getInstance(el)
  probe.visible.value = false
  await nextTick()
  expect(probe.Widget.getInstance(el)).toBeNull()
  expect(probe.calls.at(-1)).toBe(live)
})

test('a chunk that fails to load dispatches load-error once, without the console, and is not loaded again', async () => {
  const errorLog = vi.spyOn(console, 'error')
  const warnLog = vi.spyOn(console, 'warn')
  const probe = harness()
  await render(probe.component)
  const reason = new Error('chunk failed')
  probe.reject(reason)
  await expect.poll(() => probe.errors).toEqual([reason])
  probe.value.value = 5
  await nextTick()
  probe.text.value = 'b'
  await nextTick()
  expect(probe.load).toHaveBeenCalledOnce()
  expect(probe.errors).toEqual([reason])
  expect(probe.updated).not.toHaveBeenCalled()
  expect(errorLog).not.toHaveBeenCalled()
  expect(warnLog).not.toHaveBeenCalled()
})

test('load-error does not bubble, and a load that fails after unmount dispatches nothing', async () => {
  const probe = harness()
  const bubbled: unknown[] = []
  const view = await render({
    render: () => h('section', { onLoadError: (event: Event) => bubbled.push(event) }, [h(probe.component)]),
  })
  const el = element(view.container)
  const seen: unknown[] = []
  el.addEventListener('load-error', (event) => seen.push(event))
  const reason = new Error('chunk failed')
  probe.reject(reason)
  await expect.poll(() => probe.errors).toEqual([reason])
  expect(bubbled).toEqual([])

  const late = harness()
  const lateView = await render(late.component)
  const lateEl = element(lateView.container)
  const lateSeen: unknown[] = []
  lateEl.addEventListener('load-error', (event) => lateSeen.push(event))
  await lateView.unmount()
  late.reject(new Error('too late'))
  await new Promise((resolve) => setTimeout(resolve, 20))
  expect(lateSeen).toEqual([])
  expect(seen).toHaveLength(1)
})

test('a widget that throws while starting dispatches load-error, cleans up and retries only on a new config', async () => {
  const probe = harness()
  const { container } = await render(probe.component)
  const el = element(container)
  const reason = new Error('create failed')
  probe.create.mockImplementationOnce((target, config) => {
    // Half-built: registered, then throws.
    probe.instances.set(target, new probe.Widget(target, config))
    throw reason
  })
  probe.resolve(probe.Widget)
  await expect.poll(() => probe.errors).toEqual([reason])
  expect(probe.Widget.getInstance(el)).toBeNull()
  probe.text.value = 'b'
  await nextTick()
  expect(probe.create).toHaveBeenCalledOnce()
  expect(probe.updated).not.toHaveBeenCalled()
  probe.value.value = 2
  await nextTick()
  expect(probe.create).toHaveBeenCalledTimes(2)
  expect(probe.Widget.getInstance(el)?.config).toEqual({ nested: { value: 2 } })
  expect(probe.errors).toEqual([reason])
})

test('the directive renders no server props', () => {
  const directive = createWidgetDirective<HTMLElement, never, object, unknown>({
    load: () => Promise.reject(new Error('never on the server')),
    config: () => ({}),
  })
  expect(directive.getSSRProps?.({} as never, {} as never)).toEqual({})
})
