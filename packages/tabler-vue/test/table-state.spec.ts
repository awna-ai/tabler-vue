import { expect, test } from 'vitest'
import { effectScope, nextTick, watch } from 'vue'
import { useTableState, type FilterClause, type TableSort } from '../src/index'

function required<T>(value: T | undefined | null): T {
  if (value === undefined || value === null) throw new Error('Missing test value')
  return value
}

test('table state defaults and page-only changes', async () => {
  const scope = effectScope()
  try {
    const state = required(scope.run(() => useTableState()))
    expect([state.page.value, state.pageSize.value, state.sort.value, state.filters.value]).toEqual([
      1,
      20,
      null,
      [],
    ])
    state.page.value = 3
    await nextTick()
    expect(state.page.value).toBe(3)
  } finally {
    scope.stop()
  }
})
test('copies options and resets on replacements and deep mutations', async () => {
  const scope = effectScope()
  try {
    const sort: TableSort = { key: 'name', dir: 'asc' }
    const filters: FilterClause[] = [{ field: 'name', op: 'contains', value: 'old' }]
    const state = required(scope.run(() => useTableState({ pageSize: 10, sort, filters })))
    sort.dir = 'desc'
    required(filters[0]).value = 'outside'
    filters.push({ field: 'archived', op: 'present' })
    expect(state.sort.value).toEqual({ key: 'name', dir: 'asc' })
    expect(state.filters.value).toEqual([{ field: 'name', op: 'contains', value: 'old' }])
    expect(state.pageSize.value).toBe(10)
    for (const change of [
      () => {
        state.sort.value = { key: 'amount', dir: 'asc' }
      },
      () => {
        required(state.sort.value).dir = 'desc'
      },
      () => {
        state.filters.value = []
      },
      () => {
        state.filters.value.push({ field: 'archived', op: 'absent' })
      },
      () => {
        state.pageSize.value = 50
      },
    ]) {
      state.page.value = 3
      change()
      await nextTick()
      expect(state.page.value).toBe(1)
    }
  } finally {
    scope.stop()
  }
})
test.each([0, -1, 1.5, NaN, Infinity])('invalid page size %s uses 20', (size) => {
  const scope = effectScope()
  try {
    expect(required(scope.run(() => useTableState({ pageSize: size }))).pageSize.value).toBe(20)
  } finally {
    scope.stop()
  }
})

test('same-tick restore keeps its saved page', async () => {
  const scope = effectScope()
  try {
    const state = required(scope.run(() => useTableState()))
    state.filters.value = [{ field: 'name', op: 'eq', value: 'saved' }]
    state.page.value = 3
    await nextTick()
    expect(state.page.value).toBe(3)
  } finally {
    scope.stop()
  }
})
test('synchronous consumers see the reset page with new filters', () => {
  const scope = effectScope()
  try {
    const observed: number[] = []
    const state = required(
      scope.run(() => {
        const state = useTableState()
        watch(state.filters, () => observed.push(state.page.value), { flush: 'sync' })
        return state
      }),
    )
    state.page.value = 5
    state.filters.value = [{ field: 'name', op: 'eq', value: 'saved' }]
    expect(observed).toEqual([1])
  } finally {
    scope.stop()
  }
})
test.each([
  [4, 4],
  [0, 1],
  [2.5, 1],
  [Infinity, 1],
  [NaN, 1],
])('initial page %s becomes %s', (page, expected) => {
  const scope = effectScope()
  try {
    expect(required(scope.run(() => useTableState({ page }))).page.value).toBe(expected)
  } finally {
    scope.stop()
  }
})
