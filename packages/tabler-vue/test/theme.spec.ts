import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { watch } from 'vue'
import { createTheme } from '../src/index'
import type { ThemeController, ThemePatch, ThemeState, ThemeStorage } from '../src/index'
import { deferred, mediaQuery, recordAttributes, storage } from './support/theme'

describe.each(['light', 'dark'])('%s theme controller', (appearance) => {
  let root: HTMLElement
  const controllers: ThemeController[] = []
  beforeEach(() => {
    document.documentElement.setAttribute('data-bs-theme', appearance)
    root = document.createElement('div')
    document.body.append(root)
  })
  afterEach(() => {
    for (const controller of controllers.splice(0)) controller.stop()
    root.remove()
    document.documentElement.removeAttribute('data-bs-theme')
  })
  function setup(options: Parameters<typeof createTheme>[0] = {}) {
    const adapter = storage()
    const query = mediaQuery(appearance === 'dark')
    const controller = createTheme({ root, storage: adapter, media: query.media, ...options })
    controllers.push(controller)
    return { controller, adapter, query }
  }

  test('writes defaults synchronously before an asynchronous load', async () => {
    const load = deferred<ThemeState | null>()
    const { controller } = setup({
      defaults: { mode: 'dark', primary: 'red' },
      storage: { load: () => load.promise, save() {} },
    })
    const started = controller.start()
    expect(root.getAttribute('data-bs-theme')).toBe('dark')
    expect(root.getAttribute('data-bs-theme-primary')).toBe('red')
    load.resolve({ mode: 'light', primary: 'blue' })
    await started
    expect(controller.theme.value).toEqual({ mode: 'light', primary: 'blue' })
    expect(controller.resolved.value).toBe('light')
    expect(root.getAttribute('data-bs-theme-primary')).toBe('blue')
  })

  test('applies synchronous storage before start returns', async () => {
    const adapter = storage({ mode: 'dark', primary: 'green' })
    const { controller } = setup({ storage: adapter })
    const started = controller.start()
    expect(root.getAttribute('data-bs-theme')).toBe('dark')
    expect(root.getAttribute('data-bs-theme-primary')).toBe('green')
    expect(adapter.save).not.toHaveBeenCalled()
    await started
  })

  test('merges in-flight changes per key and saves exactly once', async () => {
    const load = deferred<ThemeState | null>()
    const adapter = { load: () => load.promise, save: vi.fn() }
    const { controller } = setup({ storage: adapter, defaults: { primary: 'blue', radius: '1' } })
    controller.update({ mode: 'dark' })
    expect(adapter.save).not.toHaveBeenCalled()
    const started = controller.start()
    controller.update({ primary: 'red', radius: null })
    expect(adapter.save).not.toHaveBeenCalled()
    load.resolve({ mode: 'light', primary: 'green', base: 'stone', radius: '2', font: 'serif' })
    await started
    expect(controller.theme.value).toEqual({ mode: 'dark', primary: 'red', base: 'stone', font: 'serif' })
    expect(root.hasAttribute('data-bs-theme-radius')).toBe(false)
    expect(adapter.save).toHaveBeenCalledExactlyOnceWith(controller.theme.value)
  })

  test('preserves a later synchronous watcher update while loading', async () => {
    const load = deferred<ThemeState | null>()
    const adapter = { load: () => load.promise, save: vi.fn() }
    const { controller } = setup({ storage: adapter })
    const started = controller.start()
    let corrected = false
    const unwatch = watch(
      controller.theme,
      (state) => {
        if (state.primary === 'red' && !corrected) {
          corrected = true
          controller.update({ primary: 'green' })
        }
      },
      { flush: 'sync' },
    )
    controller.update({ primary: 'red' })
    expect(controller.theme.value.primary).toBe('green')
    load.resolve({ mode: 'auto' })
    await started
    expect(controller.theme.value.primary).toBe('green')
    expect(adapter.save).toHaveBeenCalledExactlyOnceWith({ mode: 'auto', primary: 'green' })
    unwatch()
  })

  test('does not treat unchanged patch fields as in-flight changes', async () => {
    const load = deferred<ThemeState | null>()
    const { controller } = setup({ storage: { load: () => load.promise, save() {} } })
    const started = controller.start()
    controller.update({ mode: 'auto', primary: 'red' })
    load.resolve({ mode: 'dark', primary: 'green' })
    await started
    expect(controller.theme.value).toEqual({ mode: 'dark', primary: 'red' })
  })

  test('follows auto with exactly one listener and removes it on mode changes and stop', async () => {
    const { controller, query } = setup()
    await controller.start()
    expect(query.listeners.size).toBe(1)
    query.change(true)
    expect(controller.resolved.value).toBe('dark')
    expect(root.getAttribute('data-bs-theme')).toBe('dark')
    controller.update({ mode: 'light' })
    expect(query.listeners.size).toBe(0)
    query.change(false)
    query.change(true)
    expect(root.getAttribute('data-bs-theme')).toBe('light')
    controller.update({ mode: 'auto' })
    controller.update({ mode: 'auto' })
    expect(query.listeners.size).toBe(1)
    expect(controller.resolved.value).toBe('dark')
    controller.stop()
    expect(query.listeners.size).toBe(0)
  })

  test('unsets every optional attribute and ignores no-op patches', async () => {
    const { controller, adapter } = setup({
      defaults: { primary: 'red', base: 'gray', font: 'comic', radius: '0' },
    })
    await controller.start()
    const readWrites = recordAttributes(root)
    controller.update({ mode: 'auto', primary: 'red' })
    controller.update({})
    expect(adapter.save).not.toHaveBeenCalled()
    expect(readWrites()).toEqual([])
    for (const key of ['primary', 'base', 'font', 'radius'] as const) {
      controller.update({ [key]: null })
      expect(root.hasAttribute(`data-bs-theme-${key}`)).toBe(false)
      expect(Object.hasOwn(controller.theme.value, key)).toBe(false)
    }
    expect(adapter.save).toHaveBeenCalledTimes(4)
  })

  test('replaces frozen state and notifies a consumer watch', async () => {
    const { controller } = setup()
    const previous = controller.theme.value
    const changed = vi.fn()
    const unwatch = watch(controller.theme, changed, { flush: 'sync' })
    controller.update({ primary: 'red' })
    expect(controller.theme.value).not.toBe(previous)
    expect(Object.isFrozen(controller.theme.value)).toBe(true)
    expect(changed).toHaveBeenCalledTimes(1)
    unwatch()
    await controller.start()
  })

  test.each(
    [
      { mode: 'unknown', primary: 'invalid', base: 'mist', font: 'invalid', radius: '9', extra: 'invalid' },
      { mode: 7, primary: 3, base: {}, font: [], radius: false },
      [],
      'invalid',
      null,
      new Date(),
    ].map((saved) => ({ saved })),
  )('drops invalid stored values without ever writing them: %j', async ({ saved }) => {
    const { controller } = setup({
      defaults: { mode: 'light', primary: 'blue' },
      storage: { load: () => saved as unknown as ThemeState, save() {} },
    })
    const readWrites = recordAttributes(root)
    await controller.start()
    expect(controller.theme.value).toEqual({ mode: 'light', primary: 'blue' })
    const writes = readWrites()
    expect(writes.filter((value) => value !== null)).toEqual(expect.arrayContaining(['light', 'blue']))
    expect(writes.every((value) => value === null || value === 'light' || value === 'blue')).toBe(true)
    expect(Array.from(root.attributes, (attribute) => [attribute.name, attribute.value])).toEqual([
      ['data-bs-theme', 'light'],
      ['data-bs-theme-primary', 'blue'],
    ])
    expect(controller.error.value).toBeNull()
  })

  test('validates defaults and JavaScript patches without writing invalid values', async () => {
    const { controller, adapter } = setup({
      defaults: { mode: 'invalid', primary: 'invalid', base: 5 } as unknown as ThemeState,
    })
    const readWrites = recordAttributes(root)
    await controller.start()
    for (const patch of [
      null,
      [],
      'invalid',
      { mode: null, primary: 9, base: 'mist', font: {}, radius: '9' },
      { primary: 'invalid' },
    ]) {
      controller.update(patch as unknown as ThemePatch)
    }
    expect(controller.theme.value).toEqual({ mode: 'auto' })
    expect(readWrites().every((value) => value === null || value === appearance)).toBe(true)
    expect(adapter.save).not.toHaveBeenCalled()
    expect(controller.error.value).toBeNull()
  })

  test('mirrors the resolved mode and follows auto', async () => {
    const { controller, query } = setup({ mirror: ['data-theme'] })
    await controller.start()
    expect(root.getAttribute('data-theme')).toBe(appearance)
    query.change(true)
    expect(root.getAttribute('data-theme')).toBe('dark')
  })

  test.each(['class', 'onclick', 'data-', 'DATA-THEME', 'data-bs-theme', 'data-bs-theme-primary', 'style'])(
    'rejects invalid mirror %s at construction',
    (name) => {
      expect(() => setup({ mirror: [name] })).toThrow(TypeError)
      expect(() => setup({ mirror: [name] })).toThrow(name)
    },
  )

  test.each(['throw', 'reject'])('records a load %s without rejecting start', async (kind) => {
    const failure = kind === 'throw' ? new Error('Unavailable') : { reason: 'unavailable' }
    const { controller } = setup({
      defaults: { mode: 'dark' },
      storage: {
        load:
          kind === 'throw'
            ? () => {
                throw new Error('Unavailable')
              }
            : vi.fn<ThemeStorage['load']>().mockRejectedValue(failure),
        save() {},
      },
    })
    await expect(controller.start()).resolves.toBeUndefined()
    expect(controller.error.value).toBeInstanceOf(Error)
    if (kind === 'reject') expect(controller.error.value?.cause).toBe(failure)
    expect(controller.theme.value).toEqual({ mode: 'dark' })
    expect(root.getAttribute('data-bs-theme')).toBe('dark')
  })

  test.each(['throw', 'reject'])('records a save %s and clears it after success', async (kind) => {
    const failure = new Error('Unavailable')
    const adapter = storage()
    adapter.save.mockImplementationOnce(() => {
      if (kind === 'throw') throw failure
      return Promise.reject(failure)
    })
    const { controller } = setup({ storage: adapter })
    await controller.start()
    controller.update({ primary: 'red' })
    await Promise.resolve()
    expect(controller.error.value).toBe(failure)
    controller.update({ primary: 'green' })
    expect(controller.error.value).toBeNull()
    expect(adapter.save).toHaveBeenLastCalledWith({ mode: 'auto', primary: 'green' })
  })

  test('clears a load error after a successful restart', async () => {
    const adapter = storage()
    adapter.load.mockImplementationOnce(() => {
      throw new Error('Unavailable')
    })
    const { controller } = setup({ storage: adapter })
    await controller.start()
    expect(controller.error.value).toBeInstanceOf(Error)
    controller.stop()
    await controller.start()
    expect(controller.error.value).toBeNull()
  })

  test.each(['resolve', 'reject'])(
    'ignores a late load %s after stop and reloads on restart',
    async (kind) => {
      const pending = deferred<ThemeState | null>()
      const adapter = storage({ mode: 'light' })
      adapter.load.mockReturnValueOnce(pending.promise)
      const { controller, query } = setup({ storage: adapter })
      const started = controller.start()
      controller.stop()
      const readWrites = recordAttributes(root)
      controller.update({ mode: 'dark' })
      query.change(true)
      if (kind === 'resolve') pending.resolve({ mode: 'light', primary: 'green' })
      else pending.reject(new Error('Late failure'))
      await started
      expect(controller.theme.value).toEqual({ mode: 'dark' })
      expect(controller.error.value).toBeNull()
      expect(readWrites()).toEqual([])
      expect(adapter.save).not.toHaveBeenCalled()
      await controller.start()
      expect(adapter.load).toHaveBeenCalledTimes(2)
      expect(controller.theme.value.mode).toBe('dark')
      expect(root.getAttribute('data-bs-theme')).toBe('dark')
    },
  )

  test('ignores an older load while a restarted load is active', async () => {
    const older = deferred<ThemeState | null>()
    const newer = deferred<ThemeState | null>()
    const adapter = storage()
    adapter.load.mockReturnValueOnce(older.promise).mockReturnValueOnce(newer.promise)
    const { controller } = setup({ storage: adapter })
    const first = controller.start()
    controller.stop()
    const second = controller.start()
    older.resolve({ mode: 'dark', primary: 'red' })
    await first
    expect(controller.theme.value).toEqual({ mode: 'auto' })
    newer.resolve({ mode: 'light', primary: 'green' })
    await second
    expect(controller.theme.value).toEqual({ mode: 'light', primary: 'green' })
    expect(adapter.save).not.toHaveBeenCalled()
  })

  test('passes overlapping saves the full states in update order and clears an error after async success', async () => {
    const saved = deferred<undefined>()
    const adapter = storage()
    adapter.save
      .mockImplementationOnce(() => {
        throw new Error('Unavailable')
      })
      .mockReturnValueOnce(saved.promise)
    const { controller } = setup({ storage: adapter })
    await controller.start()
    controller.update({ primary: 'red' })
    expect(controller.error.value).toBeInstanceOf(Error)
    controller.update({ primary: 'green' })
    expect(controller.error.value).toBeInstanceOf(Error)
    saved.resolve(undefined)
    await saved.promise
    expect(controller.error.value).toBeNull()
    const first = deferred<undefined>()
    const second = deferred<undefined>()
    adapter.save.mockReturnValueOnce(first.promise).mockReturnValueOnce(second.promise)
    controller.update({ primary: 'blue' })
    controller.update({ mode: 'dark' })
    expect(adapter.save).toHaveBeenNthCalledWith(3, { mode: 'auto', primary: 'blue' })
    expect(adapter.save).toHaveBeenNthCalledWith(4, { mode: 'dark', primary: 'blue' })
    second.resolve(undefined)
    first.resolve(undefined)
    await Promise.all([first.promise, second.promise])
  })

  test('ignores malformed object accessors in defaults and updates', async () => {
    const invalid = {
      get primary(): never {
        throw new Error('Invalid accessor')
      },
    }
    const { controller } = setup({ defaults: invalid })
    await controller.start()
    controller.update(invalid)
    controller.update(
      new Proxy(
        {},
        {
          getPrototypeOf(): never {
            throw new Error('Invalid prototype')
          },
        },
      ),
    )
    expect(controller.theme.value).toEqual({ mode: 'auto' })
    expect(controller.error.value).toBeNull()
  })

  test('returns the same start promise and loads only once', async () => {
    const pending = deferred<ThemeState | null>()
    const adapter = storage()
    adapter.load.mockReturnValueOnce(pending.promise)
    const { controller } = setup({ storage: adapter })
    const first = controller.start()
    expect(controller.start()).toBe(first)
    expect(adapter.load).toHaveBeenCalledTimes(1)
    pending.resolve(null)
    await first
    expect(controller.start()).toBe(first)
  })

  test('supports disabled storage and saves no changes after stop', async () => {
    const { controller } = setup({ storage: null })
    controller.update({ primary: 'red' })
    await controller.start()
    expect(root.getAttribute('data-bs-theme-primary')).toBe('red')
    controller.update({ primary: 'green' })
    controller.stop()
    controller.update({ primary: 'blue' })
    expect(root.getAttribute('data-bs-theme-primary')).toBe('green')
    expect(controller.theme.value.primary).toBe('blue')
  })

  test('resolves auto at construction and writes it synchronously on start', async () => {
    const { controller } = setup()
    expect(controller.resolved.value).toBe(appearance)
    const started = controller.start()
    expect(root.getAttribute('data-bs-theme')).toBe(appearance)
    await started
  })

  test('picks up a preference flip between construction and start', async () => {
    const { controller, query } = setup()
    query.change(appearance !== 'dark')
    expect(controller.resolved.value).toBe(appearance)
    const started = controller.start()
    expect(root.getAttribute('data-bs-theme')).toBe(appearance === 'dark' ? 'light' : 'dark')
    await started
  })

  test('runs without matchMedia', async () => {
    const original = Object.getOwnPropertyDescriptor(window, 'matchMedia')
    try {
      Object.defineProperty(window, 'matchMedia', { configurable: true, writable: true, value: undefined })
      const controller = createTheme({ root, storage: null })
      controllers.push(controller)
      expect(controller.resolved.value).toBe('light')
      await controller.start()
      expect(root.getAttribute('data-bs-theme')).toBe('light')
      expect(controller.error.value).toBeNull()
    } finally {
      if (original) Object.defineProperty(window, 'matchMedia', original)
      else Reflect.deleteProperty(window, 'matchMedia')
    }
  })

  test.each([7, { toString: () => 'data-theme' }])('rejects non-string mirror %s', (name) => {
    expect(() => setup({ mirror: [name as unknown as string] })).toThrow(TypeError)
    expect(() => setup({ mirror: [name as unknown as string] })).toThrow(
      'Invalid theme mirror attribute: ' + String(name),
    )
  })

  test('owns its validated mirror names', async () => {
    const mirror = ['data-theme']
    const { controller } = setup({ mirror })
    mirror[0] = 'data-other'
    mirror.push('data-extra')
    await controller.start()
    expect(root.getAttribute('data-theme')).toBe(appearance)
    expect(root.hasAttribute('data-other')).toBe(false)
    expect(root.hasAttribute('data-extra')).toBe(false)
  })

  test.each(['disabled', 'empty', 'stored'])(
    'keeps the current restart base with %s storage',
    async (kind) => {
      const adapter = storage()
      const { controller } = setup({ storage: kind === 'disabled' ? null : adapter })
      await controller.start()
      controller.update({ mode: 'dark', primary: 'red' })
      controller.stop()
      adapter.save.mockClear()
      if (kind === 'stored') adapter.load.mockReturnValue({ mode: 'light' })
      await controller.start()
      expect(controller.theme.value).toEqual({ mode: kind === 'stored' ? 'light' : 'dark', primary: 'red' })
      expect(adapter.save).not.toHaveBeenCalled()
    },
  )

  test.each(['resolve', 'reject'])('ignores an older save that will %s', async (olderOutcome) => {
    const older = deferred<undefined>()
    const newer = deferred<undefined>()
    const adapter = storage()
    adapter.save.mockReturnValueOnce(older.promise).mockReturnValueOnce(newer.promise)
    const { controller } = setup({ storage: adapter })
    await controller.start()
    controller.update({ primary: 'red' })
    controller.update({ primary: 'green' })
    const failure = new Error('Newest save failed')
    if (olderOutcome === 'resolve') newer.reject(failure)
    else newer.resolve(undefined)
    await Promise.resolve()
    if (olderOutcome === 'resolve') older.resolve(undefined)
    else older.reject(new Error('Old save failed'))
    await Promise.resolve()
    expect(controller.error.value).toBe(olderOutcome === 'resolve' ? failure : null)
  })

  test('ignores a save rejection after stop', async () => {
    const saved = deferred<undefined>()
    const adapter = storage()
    adapter.save.mockReturnValueOnce(saved.promise)
    const { controller } = setup({ storage: adapter })
    await controller.start()
    controller.update({ primary: 'red' })
    controller.stop()
    saved.reject(new Error('Old save failed'))
    await Promise.resolve()
    expect(controller.error.value).toBeNull()
  })

  test('does not clear a restarted load error when an old save resolves', async () => {
    const saved = deferred<undefined>()
    const adapter = storage()
    adapter.save.mockReturnValueOnce(saved.promise)
    const { controller } = setup({ storage: adapter })
    await controller.start()
    controller.update({ primary: 'red' })
    controller.stop()
    const failure = new Error('Restart load failed')
    adapter.load.mockImplementationOnce(() => {
      throw failure
    })
    await controller.start()
    saved.resolve(undefined)
    await Promise.resolve()
    expect(controller.error.value).toBe(failure)
  })

  test('keeps unsaved per-key changes across a failed load and saves them on restart', async () => {
    const load = deferred<ThemeState | null>()
    const adapter = storage({ mode: 'light', primary: 'green', base: 'stone', radius: '2' })
    adapter.load.mockReturnValueOnce(load.promise)
    const { controller } = setup({ storage: adapter, defaults: { radius: '1' } })
    controller.update({ mode: 'dark' })
    const started = controller.start()
    controller.update({ primary: 'red', radius: null })
    load.reject(new Error('Load failed'))
    await started
    expect(adapter.save).not.toHaveBeenCalled()
    controller.stop()
    await controller.start()
    expect(controller.theme.value).toEqual({ mode: 'dark', primary: 'red', base: 'stone' })
    expect(adapter.save).toHaveBeenCalledExactlyOnceWith(controller.theme.value)
  })

  test('saves the whole current theme on a change after a failed load', async () => {
    const adapter = storage()
    adapter.load.mockImplementationOnce(() => {
      throw new Error('Load failed')
    })
    const { controller } = setup({ storage: adapter, defaults: { primary: 'blue' } })
    await controller.start()
    controller.update({ mode: 'dark' })
    expect(adapter.save).toHaveBeenCalledExactlyOnceWith({ mode: 'dark', primary: 'blue' })
  })

  test.each([undefined, 'green'] as const)(
    'clears pending changes after a failed load when a newer change is saved (stored primary: %s)',
    async (primary) => {
      const stored: ThemeState = { mode: 'light', ...(primary ? { primary } : {}) }
      const adapter = storage(stored)
      adapter.load.mockImplementationOnce(() => {
        throw new Error('Load failed')
      })
      const { controller } = setup({ storage: adapter })
      controller.update({ mode: 'dark' })
      const failedStart = controller.start()
      await failedStart
      expect(controller.start()).toBe(failedStart)
      controller.update({ mode: 'light' })
      expect(adapter.save).toHaveBeenCalledExactlyOnceWith({ mode: 'light' })
      controller.stop()
      await controller.start()
      expect(controller.theme.value).toEqual(stored)
      expect(adapter.save).toHaveBeenLastCalledWith({ mode: 'light' })
      expect(adapter.save).toHaveBeenCalledTimes(1)
      expect(adapter.load).toHaveBeenCalledTimes(2)
    },
  )

  test('mutates exactly the changed optional attribute', async () => {
    const { controller } = setup({ mirror: ['data-theme'] })
    await controller.start()
    const observer = new MutationObserver(() => {})
    observer.observe(root, { attributes: true })
    try {
      controller.update({ primary: 'red' })
      expect(observer.takeRecords().map((record) => record.attributeName)).toEqual(['data-bs-theme-primary'])
    } finally {
      observer.disconnect()
    }
  })

  test('a media flip mutates only the mode and mirrors', async () => {
    const { controller, query } = setup({
      mirror: ['data-theme', 'data-appearance'],
      defaults: { primary: 'red' },
    })
    await controller.start()
    const observer = new MutationObserver(() => {})
    observer.observe(root, { attributes: true })
    try {
      query.change(appearance !== 'dark')
      expect(observer.takeRecords().map((record) => record.attributeName)).toEqual([
        'data-bs-theme',
        'data-theme',
        'data-appearance',
      ])
    } finally {
      observer.disconnect()
    }
  })

  test.each(['sync', 'async'])(
    'settles start and applies the root after a consumer watcher throws during a %s load',
    async (kind) => {
      const loaded: ThemeState = { mode: 'auto', primary: 'red' }
      const adapter = storage(loaded)
      if (kind === 'async') adapter.load.mockImplementation(() => Promise.resolve(loaded))
      const { controller, query } = setup({ storage: adapter, defaults: { mode: 'dark' } })
      controller.update({ radius: '2' })
      const failure = new Error('Consumer failed')
      let thrown = false
      const unwatch = watch(
        controller.theme,
        (state) => {
          if (state.primary === 'red' && !thrown) {
            thrown = true
            throw failure
          }
        },
        { flush: 'sync' },
      )
      try {
        await expect(controller.start()).resolves.toBeUndefined()
        expect(controller.theme.value).toEqual({ ...loaded, radius: '2' })
        expect(root.getAttribute('data-bs-theme')).toBe(appearance)
        expect(query.listeners.size).toBe(1)
        expect(root.getAttribute('data-bs-theme-primary')).toBe('red')
        expect(adapter.save).toHaveBeenCalledExactlyOnceWith({ ...loaded, radius: '2' })
        expect(controller.error.value?.message).toBe('Applying the loaded theme failed')
        expect(controller.error.value?.cause).toBe(failure)
        controller.stop()
        await expect(controller.start()).resolves.toBeUndefined()
        expect(adapter.load).toHaveBeenCalledTimes(2)
        expect(controller.theme.value).toEqual({ ...loaded, radius: '2' })
        expect(root.getAttribute('data-bs-theme')).toBe(appearance)
        expect(query.listeners.size).toBe(1)
        expect(controller.error.value).toBeNull()
      } finally {
        unwatch()
      }
    },
  )
})
