import { afterEach, beforeEach, describe, expect, test } from 'vitest'
import { createApp, defineComponent, h } from 'vue'
import type { App } from 'vue'
import { createTheme, provideTheme, useTheme } from '../src/index'

describe.each(['light', 'dark'])('%s theme injection', (appearance) => {
  let root: HTMLElement
  let app: App | undefined
  beforeEach(() => {
    document.documentElement.setAttribute('data-bs-theme', appearance)
    root = document.createElement('div')
    document.body.append(root)
  })
  afterEach(() => {
    app?.unmount()
    app = undefined
    root.remove()
    document.documentElement.removeAttribute('data-bs-theme')
  })

  test('provides the same controller from a parent to a child', () => {
    const controller = createTheme({ root, storage: null, defaults: { mode: 'dark' } })
    function Child() {
      const injected = useTheme()
      expect(injected).toBe(controller)
      return h('span', injected.theme.value.mode)
    }
    const Parent = defineComponent({
      setup() {
        expect(provideTheme(controller)).toBe(controller)
        return () => h(Child)
      },
    })
    app = createApp(Parent)
    app.mount(root)
    expect(root.textContent).toBe('dark')
  })

  test('provides the same controller from the app to a component', () => {
    const controller = createTheme({ root, storage: null, defaults: { mode: 'dark' } })
    const Child = defineComponent({
      setup() {
        const injected = useTheme()
        expect(injected).toBe(controller)
        return () => h('span', injected.theme.value.mode)
      },
    })
    app = createApp(Child)
    expect(provideTheme(controller, app)).toBe(controller)
    app.mount(root)
    expect(root.textContent).toBe('dark')
  })

  test('provides the same controller in the app injection context', () => {
    const controller = createTheme({ root, storage: null })
    app = createApp({ render: () => null })
    expect(provideTheme(controller, app)).toBe(controller)
    expect(app.runWithContext(() => useTheme())).toBe(controller)
    app.mount(root)
  })

  test('reports the missing injection context', () => {
    expect(() => useTheme()).toThrow('useTheme() must be called in setup() or inside app.runWithContext()')
  })

  test('reports the missing provider from a real component', () => {
    const errors: unknown[] = []
    app = createApp(
      defineComponent({
        setup() {
          useTheme()
          return () => null
        },
      }),
    )
    app.config.errorHandler = (error) => {
      errors.push(error)
    }
    app.mount(root)
    expect(errors).toHaveLength(1)
    expect(errors[0]).toBeInstanceOf(Error)
    expect((errors[0] as Error).message).toBe('useTheme() needs provideTheme() in an ancestor component')
  })
})
