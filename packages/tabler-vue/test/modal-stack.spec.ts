import { afterEach, expect, test } from 'vitest'
import { ref } from 'vue'
import {
  clearDeferredReturns,
  contains,
  deferReturn,
  entriesAbove,
  isCovered,
  push,
  pushCount,
  remove,
  takeDeferredReturns,
  top,
  type Entry,
} from '../src/layer/modal-stack'

const entries: Entry[] = []
function entry(parent?: Entry): Entry {
  const value: Entry = {
    wrapper: ref(document.createElement('div')),
    dialog: ref(document.createElement('div')),
    depth: ref(0),
    parent,
  }
  entries.push(value)
  return value
}
afterEach(() => {
  for (const value of entries) remove(value)
  entries.length = 0
  takeDeferredReturns()
  expect(top()).toBeUndefined()
})

test('inserts ancestors below their lowest descendant even when children mount first', () => {
  const outer = entry()
  const middle = entry(outer)
  const inner = entry(middle)
  push(inner)
  push(middle)
  push(outer)
  expect([outer.depth.value, middle.depth.value, inner.depth.value]).toEqual([0, 1, 2])
  expect(top()).toBe(inner)
  expect(isCovered(outer)).toBe(true)
  expect(isCovered(middle)).toBe(true)
  expect(isCovered(inner)).toBe(false)
  expect(outer.wrapper.value?.inert).toBe(true)
  expect(middle.wrapper.value?.inert).toBe(true)
  expect(inner.wrapper.value?.inert).toBe(false)
  push(middle)
  expect([outer.depth.value, middle.depth.value, inner.depth.value]).toEqual([0, 1, 2])
  remove(inner)
  expect(top()).toBe(middle)
  remove(middle)
  expect(top()).toBe(outer)
})

test('reassigns depths on push only and tolerates missing wrappers', () => {
  const first = entry()
  const second = entry()
  const third = entry()
  second.wrapper.value = null
  push(first)
  push(second)
  push(third)
  remove(first)
  expect([second.depth.value, third.depth.value]).toEqual([1, 2])
  expect(first.depth.value).toBe(0)
  expect(isCovered(first)).toBe(false)
  push(second)
  expect([third.depth.value, second.depth.value]).toEqual([0, 1])
  expect(top()).toBe(second)
  remove(second)
  remove(second)
  expect(third.depth.value).toBe(0)
})

test('clears inert only on a new top and never touches the removed wrapper', () => {
  const outer = entry()
  const middle = entry(outer)
  const inner = entry(middle)
  push(outer)
  push(middle)
  push(inner)
  remove(middle)
  expect(middle.wrapper.value?.inert).toBe(true)
  expect(outer.wrapper.value?.inert).toBe(true)
  expect(inner.wrapper.value?.inert).toBe(false)
  // The leaving transition owns this flag, including on the removed top.
  const wrapper = inner.wrapper.value
  if (!wrapper) throw new Error('Missing inner wrapper')
  wrapper.inert = true
  remove(inner)
  expect(inner.wrapper.value?.inert).toBe(true)
  expect(outer.wrapper.value?.inert).toBe(false)
  expect(outer.depth.value).toBe(0)
})

test('records entries above a close even when pushes reuse their depths', () => {
  const first = entry()
  const second = entry()
  const third = entry()
  push(first)
  push(second)
  push(third)
  const aboveOnClose = entriesAbove(second)
  expect(entriesAbove(first)).toEqual([second, third])
  expect(aboveOnClose).toEqual([third])
  remove(first)
  remove(second)
  push(entry())
  expect(entriesAbove(second)).toEqual([])
  expect(contains(second)).toBe(false)
  expect(aboveOnClose.some(contains)).toBe(true)
  remove(third)
  expect(aboveOnClose.some(contains)).toBe(false)
})

test('counts every push including re-pushing an entry', () => {
  const value = entry()
  const before = pushCount()
  push(value)
  push(value)
  remove(value)
  expect(pushCount()).toBe(before + 2)
})

test('re-pushing a covered sibling clears inert on its present wrapper', () => {
  const first = entry()
  const second = entry()
  push(first)
  push(second)
  expect(first.wrapper.value?.inert).toBe(true)
  push(first)
  expect(top()).toBe(first)
  expect(first.wrapper.value?.inert).toBe(false)
  expect(second.wrapper.value?.inert).toBe(true)
})

test('takes deferred return targets newest first and clears them after take', () => {
  const first = document.createElement('button')
  const second = document.createElement('button')
  deferReturn(first)
  deferReturn(second)
  expect(takeDeferredReturns()).toEqual([second, first])
  expect(takeDeferredReturns()).toEqual([])
})

test('preserves deferred targets on push and clears them only when the stack is empty', () => {
  const target = document.createElement('button')
  deferReturn(target)
  const value = entry()
  push(value)
  clearDeferredReturns()
  expect(takeDeferredReturns()).toEqual([target])
  deferReturn(target)
  remove(value)
  clearDeferredReturns()
  expect(takeDeferredReturns()).toEqual([])
})

test('ignores a null deferred return target', () => {
  const target = document.createElement('button')
  deferReturn(target)
  deferReturn(null)
  expect(takeDeferredReturns()).toEqual([target])
})
