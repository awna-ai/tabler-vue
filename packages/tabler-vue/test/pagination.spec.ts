import { userEvent } from 'vitest/browser'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { cleanup, render } from 'vitest-browser-vue'
import { h, ref } from 'vue'
import { TPagination, TConfigProvider } from '../src/index'
import { pageItems } from '../src/table/filters'
import { expectNoAxeViolations } from './support/axe'
import { expectClassContract } from './support/class-contract'

const examples: [number, number, (number | 'gap')[]][] = [
  [1, 1, [1]],
  [1, 7, [1, 2, 3, 'gap', 7]],
  [4, 7, [1, 2, 3, 4, 5, 6, 7]],
  [5, 10, [1, 2, 3, 4, 5, 6, 7, 'gap', 10]],
  [6, 12, [1, 'gap', 4, 5, 6, 7, 8, 'gap', 12]],
  [12, 12, [1, 'gap', 10, 11, 12]],
  [1, 4, [1, 2, 3, 4]],
]
test.each(examples)('1 pageItems(%s, %s)', (page, last, expected) => {
  expect(pageItems(page, last)).toEqual(expected)
})

test('pageItems terminates at the maximum safe integer', () => {
  const max = Number.MAX_SAFE_INTEGER
  expect(pageItems(max, max)).toEqual([1, 'gap', max - 2, max - 1, max])
})

describe.each(['light', 'dark'])('%s pagination', (theme) => {
  beforeEach(() => {
    document.documentElement.setAttribute('data-bs-theme', theme)
  })
  afterEach(() => {
    cleanup()
    document.documentElement.removeAttribute('data-bs-theme')
  })
  test('2 markup, gaps and current page', async () => {
    const screen = await render(TPagination, { props: { total: 95, pageSize: 10, page: 5 } })
    const list = screen.container.querySelector('nav[aria-label="Pagination"] > ul.pagination')
    if (!list) throw new Error('Missing pagination list')
    expect([...list.querySelectorAll('li')].map((n) => n.textContent.trim())).toEqual([
      'Previous',
      '1',
      '2',
      '3',
      '4',
      '5',
      '6',
      '7',
      '…',
      '10',
      'Next',
    ])
    expect(list.querySelector('li.disabled[aria-hidden="true"]')?.textContent).toBe('…')
    expect(list.querySelectorAll('[aria-current]').length).toBe(1)
    expect(list.querySelector('.active > button')?.getAttribute('aria-current')).toBe('page')
    await expect.element(screen.getByRole('button', { name: 'Page 5', exact: true })).toHaveTextContent('5')
  })
  test('3 navigation and disabled boundaries', async () => {
    const page = ref(5)
    const changed = vi.fn()
    const screen = await render({
      render: () =>
        h(TPagination, {
          total: 95,
          pageSize: 10,
          page: page.value,
          'onUpdate:page': (v: number) => {
            page.value = v
            changed(v)
          },
        }),
    })
    await screen.getByRole('button', { name: 'Page 5', exact: true }).click()
    expect(changed).not.toHaveBeenCalled()
    await screen.getByRole('button', { name: 'Page 7', exact: true }).click()
    expect(changed).toHaveBeenCalledExactlyOnceWith(7)
    await screen.getByRole('button', { name: 'Next', exact: true }).click()
    expect(changed.mock.calls).toEqual([[7], [8]])
    page.value = 1
    await expect.element(screen.getByRole('button', { name: 'Previous' })).toBeDisabled()
    expect(screen.container.querySelector('li.disabled > button')?.textContent).toBe('Previous')
    page.value = 10
    await expect.element(screen.getByRole('button', { name: 'Next', exact: true })).toBeDisabled()
  })
  test('4 summary is live from mount, supports empty, hidden and locale states', async () => {
    const total = ref(95)
    const page = ref(5)
    const summary = ref(true)
    const screen = await render({
      render: () =>
        h(TPagination, { total: total.value, pageSize: 10, page: page.value, summary: summary.value }),
    })
    expect(screen.container.querySelector('p[aria-live="polite"][aria-atomic="true"]')?.textContent).toBe(
      'Showing 41 to 50 of 95',
    )
    page.value = 10
    await expect.poll(() => screen.container.querySelector('p')?.textContent).toBe('Showing 91 to 95 of 95')
    total.value = 0
    await expect.poll(() => screen.container.querySelector('p')?.textContent).toBe('No results')
    expect(screen.container.querySelectorAll('[aria-label^="Page "]').length).toBe(1)
    summary.value = false
    await expect.poll(() => screen.container.querySelector('[aria-live]')).toBeNull()
    cleanup()
    const localized = await render({
      render: () =>
        h(TConfigProvider, { locale: { showing: 'Rows {from}-{to} of {total}' } }, () =>
          h(TPagination, { total: 95, pageSize: 10, page: 5 }),
        ),
    })
    expect(localized.container.textContent).toContain('Rows 41-50 of 95')
  })
  test('5 page size options and reset', async () => {
    const size = ref(20)
    const page = vi.fn()
    const changed = vi.fn()
    const screen = await render({
      render: () =>
        h(TPagination, {
          total: 200,
          page: 5,
          pageSize: size.value,
          'onUpdate:page': page,
          'onUpdate:pageSize': changed,
        }),
    })
    const select = screen.getByRole('combobox', { name: 'Rows per page' })
    expect([...screen.container.querySelectorAll('option')].map((n) => n.value)).toEqual([
      '10',
      '20',
      '50',
      '100',
    ])
    size.value = 25
    await expect
      .poll(() => [...screen.container.querySelectorAll('option')].map((n) => n.value))
      .toEqual(['10', '20', '25', '50', '100'])
    await userEvent.selectOptions(select, '50')
    expect(changed).toHaveBeenCalledExactlyOnceWith(50)
    expect(page).toHaveBeenCalledExactlyOnceWith(1)
  })
  test('6 shrinking total clamps the model', async () => {
    const total = ref(95)
    const changed = vi.fn()
    await render({
      render: () => h(TPagination, { total: total.value, page: 10, pageSize: 10, 'onUpdate:page': changed }),
    })
    total.value = 35
    await expect.poll(() => changed.mock.calls).toEqual([[4]])
  })
  test('fractional pages are floored and written back to the model', async () => {
    const changed = vi.fn()
    const screen = await render(TPagination, {
      props: { total: 95, pageSize: 10, page: 2.5, 'onUpdate:page': changed },
    })
    expect(changed).toHaveBeenCalledExactlyOnceWith(2)
    await expect
      .element(screen.getByRole('button', { name: 'Page 2', exact: true }))
      .toHaveAttribute('aria-current', 'page')
  })
  test('totals above the safe integer range are capped', async () => {
    const screen = await render(TPagination, { props: { total: Number.MAX_VALUE, pageSize: 1 } })
    await expect
      .element(screen.getByRole('button', { name: `Page ${String(Number.MAX_SAFE_INTEGER)}`, exact: true }))
      .toBeVisible()
    expect(screen.container.querySelector('p')?.textContent).toBe(
      `Showing 1 to 1 of ${String(Number.MAX_SAFE_INTEGER)}`,
    )
  })
  test.each([5, 95])('keeps a restored page until a positive total of %s arrives', async (count) => {
    const total = ref(0)
    const changed = vi.fn()
    const screen = await render({
      render: () => h(TPagination, { page: 5, pageSize: 10, total: total.value, 'onUpdate:page': changed }),
    })
    expect(screen.container.querySelector('p')?.textContent).toBe('No results')
    expect(screen.container.querySelectorAll('[aria-current="page"]').length).toBe(1)
    expect(changed).not.toHaveBeenCalled()
    total.value = count
    await expect
      .element(screen.getByRole('button', { name: count === 5 ? 'Page 1' : 'Page 5', exact: true }))
      .toHaveAttribute('aria-current', 'page')
    if (count === 5) await expect.poll(() => changed.mock.calls).toEqual([[1]])
    else expect(changed).not.toHaveBeenCalled()
  })
  test.each([
    ['Next', 9, 10],
    ['Previous', 2, 1],
  ] as const)('%s keeps keyboard focus when it reaches page %s → %s', async (direction, initial, target) => {
    const page = ref<number>(initial)
    const screen = await render({
      render: () =>
        h(TPagination, {
          page: page.value,
          total: 95,
          pageSize: 10,
          'onUpdate:page': (value: number) => {
            page.value = value
          },
        }),
    })
    const button = screen.getByRole('button', { name: direction, exact: true })
    button.element().focus()
    await expect.element(button).toHaveFocus()
    await userEvent.keyboard('{Enter}')
    expect(page.value).toBe(target)
    await expect.element(button).toBeDisabled()
    await expect
      .element(screen.getByRole('button', { name: `Page ${String(target)}`, exact: true }))
      .toHaveFocus()
  })
  test('7 axe and class contract', async () => {
    const screen = await render(TPagination, { props: { total: 95, pageSize: 10, page: 5 } })
    expectClassContract(screen.container)
    // Upstream Tabler's palette is outside this behaviour sweep; theme work owns contrast.
    await expectNoAxeViolations(screen.container, {
      rules: { 'color-contrast': { enabled: false }, region: { enabled: false } },
    })
  })
})
