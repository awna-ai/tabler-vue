import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { createTheme, localStorageTheme } from '../src/index'
import type { ThemeController } from '../src/index'
import { mediaQuery } from './support/theme'

describe.each(['light', 'dark'])('%s theme storage', (appearance) => {
  let root: HTMLElement
  let controller: ThemeController | undefined
  beforeEach(() => {
    document.documentElement.setAttribute('data-bs-theme', appearance)
    root = document.createElement('div')
    document.body.append(root)
  })
  afterEach(() => {
    controller?.stop()
    root.remove()
    localStorage.removeItem('tabler-vue.theme')
    document.documentElement.removeAttribute('data-bs-theme')
  })

  test('writes and reads JSON with a custom key and synchronous store', () => {
    const items = new Map<string, string>()
    const store = {
      getItem: vi.fn((key: string) => items.get(key) ?? null),
      setItem: vi.fn((key: string, value: string) => {
        items.set(key, value)
      }),
    }
    const adapter = localStorageTheme('appearance', store)
    expect(store.getItem).not.toHaveBeenCalled()
    expect(adapter.load()).toBeNull()
    expect(adapter.save({ mode: 'dark', primary: 'red' })).toBeUndefined()
    expect(store.setItem).toHaveBeenCalledExactlyOnceWith('appearance', '{"mode":"dark","primary":"red"}')
    expect(adapter.load()).toEqual({ mode: 'dark', primary: 'red' })
  })

  test('uses the default key in real localStorage', () => {
    const adapter = localStorageTheme()
    expect(adapter.save({ mode: 'dark' })).toBeUndefined()
    expect(localStorage.getItem('tabler-vue.theme')).toBe('{"mode":"dark"}')
    expect(adapter.load()).toEqual({ mode: 'dark' })
  })

  test('loads and saves through the controller default adapter', async () => {
    localStorage.setItem('tabler-vue.theme', '{"mode":"dark","primary":"red"}')
    controller = createTheme({ root, media: mediaQuery(appearance === 'dark').media })
    const started = controller.start()
    expect(root.getAttribute('data-bs-theme-primary')).toBe('red')
    await started
    controller.update({ primary: 'green' })
    expect(JSON.parse(localStorage.getItem('tabler-vue.theme') ?? 'null')).toEqual({
      mode: 'dark',
      primary: 'green',
    })
  })

  test.each(['corrupt', 'read', 'write'])(
    'surfaces %s store failures through the controller',
    async (failure) => {
      const store = {
        getItem() {
          if (failure === 'read') throw new Error('Read failed')
          return failure === 'corrupt' ? '{invalid' : null
        },
        setItem() {
          throw new Error('Write failed')
        },
      }
      controller = createTheme({
        root,
        media: mediaQuery(appearance === 'dark').media,
        storage: localStorageTheme('appearance', store),
      })
      await expect(controller.start()).resolves.toBeUndefined()
      if (failure === 'write') controller.update({ mode: 'dark' })
      expect(controller.error.value).toBeInstanceOf(Error)
    },
  )
  test('does not expose corrupt stored text in its error', async () => {
    const corrupt = '{private-theme-content'
    controller = createTheme({
      root,
      media: mediaQuery(appearance === 'dark').media,
      storage: localStorageTheme('appearance', { getItem: () => corrupt, setItem() {} }),
    })
    await controller.start()
    expect(controller.error.value?.message).toBe('The stored theme is not valid JSON')
    expect(controller.error.value?.cause).toBeUndefined()
    expect(String(controller.error.value)).not.toContain(corrupt)
  })

  test.each(['getItem', 'setItem'] as const)('preserves a store %s error unchanged', (method) => {
    const failure = new Error('Store failed')
    const store = { getItem: () => null, setItem() {} }
    Object.assign(store, {
      [method]: () => {
        throw failure
      },
    })
    const adapter = localStorageTheme('appearance', store)
    expect(() => (method === 'getItem' ? adapter.load() : adapter.save({ mode: 'dark' }))).toThrow(failure)
  })
})
