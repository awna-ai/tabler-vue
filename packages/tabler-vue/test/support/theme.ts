import { vi } from 'vitest'
import type { ThemeMediaQuery, ThemeState, ThemeStorage } from '../../src/index'

export function deferred<T>() {
  let resolve!: (value: T) => void
  let reject!: (reason: unknown) => void
  const promise = new Promise<T>((yes, no) => {
    resolve = yes
    reject = no
  })
  return { promise, resolve, reject }
}

export function mediaQuery(initial = false) {
  const listeners = new Set<(event: { readonly matches: boolean }) => void>()
  let matches = initial
  const media: ThemeMediaQuery = {
    get matches() {
      return matches
    },
    addEventListener: vi.fn<ThemeMediaQuery['addEventListener']>((_type, listener) => {
      listeners.add(listener)
    }),
    removeEventListener: vi.fn<ThemeMediaQuery['removeEventListener']>((_type, listener) => {
      listeners.delete(listener)
    }),
  }
  return {
    media,
    listeners,
    change(value: boolean) {
      matches = value
      for (const listener of listeners) listener({ matches })
    },
  }
}

export function storage(state: ThemeState | null = null) {
  return { load: vi.fn<ThemeStorage['load']>(() => state), save: vi.fn<ThemeStorage['save']>() }
}

export function recordAttributes(root: HTMLElement) {
  const values: (string | null)[] = []
  function record(records: MutationRecord[]) {
    for (const mutation of records) {
      values.push(mutation.oldValue, root.getAttribute(mutation.attributeName ?? ''))
    }
  }
  const observer = new MutationObserver(record)
  observer.observe(root, { attributes: true, attributeOldValue: true })
  return () => {
    record(observer.takeRecords())
    observer.disconnect()
    return values
  }
}
