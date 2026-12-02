import { renderToString } from '@vue/server-renderer'
import { expect, test, vi } from 'vitest'
import { createSSRApp, defineComponent, h } from 'vue'
import * as api from '../src/index'

test('creates, starts and updates without browser globals or adapter access', async () => {
  expect(typeof document).toBe('undefined')
  expect(typeof window).toBe('undefined')
  const controller = api.createTheme()
  const started = controller.start()
  expect(controller.start()).toBe(started)
  await expect(started).resolves.toBeUndefined()
  expect(controller.resolved.value).toBe('light')
  controller.update({ primary: 'red', mode: 'dark' })
  expect(controller.theme.value).toEqual({ mode: 'dark', primary: 'red' })
  expect(controller.resolved.value).toBe('dark')
  controller.update({ mode: 'auto', primary: null })
  expect(controller.resolved.value).toBe('light')
  expect(controller.theme.value).toEqual({ mode: 'auto' })
  controller.stop()
  const load = vi.fn()
  const save = vi.fn()
  const options = {
    storage: { load, save },
    get media(): never {
      throw new Error('Media accessed')
    },
  }
  const isolated = api.createTheme(options)
  await isolated.start()
  isolated.update({ mode: 'light' })
  isolated.stop()
  expect(load).not.toHaveBeenCalled()
  expect(save).not.toHaveBeenCalled()
  expect(() => api.localStorageTheme()).not.toThrow()
})

test('provides the same controller to an SSR child', async () => {
  const controller = api.createTheme({ defaults: { mode: 'dark' } })
  function Child() {
    const injected = api.useTheme()
    expect(injected).toBe(controller)
    return h('span', injected.theme.value.mode)
  }
  const Parent = defineComponent({
    setup() {
      expect(api.provideTheme(controller)).toBe(controller)
      return () => h(Child)
    },
  })
  expect(await renderToString(createSSRApp(Parent))).toBe('<span>dark</span>')
})

test('provides the same controller from the SSR app to a component and its injection context', async () => {
  const controller = api.createTheme({ defaults: { mode: 'dark' } })
  const Child = defineComponent({
    setup() {
      const injected = api.useTheme()
      expect(injected).toBe(controller)
      return () => h('span', injected.theme.value.mode)
    },
  })
  const app = createSSRApp(Child)
  expect(api.provideTheme(controller, app)).toBe(controller)
  expect(app.runWithContext(() => api.useTheme())).toBe(controller)
  expect(await renderToString(app)).toBe('<span>dark</span>')
})

test('imports every theme runtime export under SSR', () => {
  for (const name of [
    'createTheme',
    'localStorageTheme',
    'provideTheme',
    'useTheme',
    'themeModes',
    'themePrimaries',
    'themeBases',
    'themeFonts',
    'themeRadii',
  ] as const)
    expect(api[name]).toBeDefined()
})

test('never accesses default browser storage on the server', async () => {
  const descriptor = Object.getOwnPropertyDescriptor(globalThis, 'localStorage')
  const get = vi.fn(() => {
    throw new Error('Browser storage accessed')
  })
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, get })
  try {
    const controller = api.createTheme()
    await controller.start()
    controller.update({ mode: 'dark', primary: 'red' })
    expect(controller.error.value).toBeNull()
    expect(get).not.toHaveBeenCalled()
  } finally {
    if (descriptor) Object.defineProperty(globalThis, 'localStorage', descriptor)
    else Reflect.deleteProperty(globalThis, 'localStorage')
  }
})

test.each(['document', 'window'])('requires both browser globals when only %s exists', async (name) => {
  vi.stubGlobal(name, {})
  try {
    const controller = api.createTheme()
    await controller.start()
    controller.update({ primary: 'red' })
    expect(controller.resolved.value).toBe('light')
    expect(controller.error.value).toBeNull()
  } finally {
    vi.unstubAllGlobals()
  }
})
