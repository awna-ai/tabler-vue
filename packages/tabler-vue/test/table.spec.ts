import { userEvent } from 'vitest/browser'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { cleanup, render } from 'vitest-browser-vue'
import { h, nextTick, ref } from 'vue'
import {
  TTable,
  TRowActions,
  TDropdown,
  TDropdownItem,
  type AsyncState,
  type TableColumn,
  type TableSort,
} from '../src/index'
import { expectNoAxeViolations } from './support/axe'
import { expectClassContract } from './support/class-contract'

const amountColumn: TableColumn = { key: 'amount', label: 'Amount', sortable: true, align: 'end', width: 120 }
const columns: readonly TableColumn[] = [
  { key: 'name', label: 'Fruit', sortable: true },
  amountColumn,
  { key: 'city', label: 'City' },
]
const pear = { id: 'pear', name: 'Pear', amount: 2, city: 'Oslo' }
const apple = { id: 'apple', name: 'Apple', amount: 4, city: 'Lima' }
const rows = [pear, apple]
function element(root: ParentNode, selector: string): HTMLElement {
  const node = root.querySelector(selector)
  if (!(node instanceof HTMLElement)) throw new Error(`Missing ${selector}`)
  return node
}
function dataText(root: ParentNode) {
  return [...root.querySelectorAll('tbody tr')].map((row) => row.firstElementChild?.textContent)
}

describe.each(['light', 'dark'])('%s table', (theme) => {
  beforeEach(() => {
    document.documentElement.setAttribute('data-bs-theme', theme)
  })
  afterEach(() => {
    cleanup()
    document.documentElement.removeAttribute('data-bs-theme')
  })

  test('cells render text and read only own properties; cell slots receive row, value and index', async () => {
    const fruit = { id: 1, html: '<b>bold</b>', nil: null, missing: undefined, number: 12 }
    const screen = await render(TTable, {
      props: {
        columns: ['html', 'nil', 'missing', 'number', 'toString', 'constructor'].map((key) => ({
          key,
          label: key,
        })),
        rows: [fruit],
      },
    })
    expect([...screen.container.querySelectorAll('td')].map((cell) => cell.textContent)).toEqual([
      '<b>bold</b>',
      '',
      '',
      '12',
      '',
      '',
    ])
    expect(screen.container.querySelector('b')).toBeNull()
    expectClassContract(screen.container)
    const cell = vi.fn(
      ({ row, value, index }: { row: Readonly<Record<string, unknown>>; value: unknown; index: number }) =>
        h('span', `${String(row.id)}:${String(value)}:${String(index)}`),
    )
    const slotted = await render(TTable, {
      props: { columns: [{ key: 'html', label: 'Text' }], rows: [fruit] },
      slots: { 'cell-html': cell },
    })
    expect(cell).toHaveBeenCalledWith({ row: fruit, value: '<b>bold</b>', index: 0 })
    expect(element(slotted.container, 'td span').textContent).toBe('1:<b>bold</b>:0')
    expectClassContract(slotted.container)
  })

  test('columns align, validate pixel widths, hide labels and expose header slots', async () => {
    const header = vi.fn(({ column }: { column: TableColumn }) => h('span', column.label + ' total'))
    const screen = await render(TTable, {
      props: {
        columns: [
          { key: 'name', label: 'Fruit', sortable: true, hideLabel: true },
          amountColumn,
          ...[0, -5, NaN, Infinity].map((width, index) => ({ key: String(index), label: 'City', width })),
        ],
        rows,
      },
      slots: { 'header-amount': header },
    })
    const headers = screen.container.querySelectorAll('th')
    expect(headers[1]?.classList.contains('text-end')).toBe(true)
    expect(headers[1]?.style.width).toBe('120px')
    for (const th of [...headers].slice(2)) expect(th.hasAttribute('style')).toBe(false)
    expect(element(screen.container, 'th .visually-hidden').textContent).toBe('Fruit')
    await expect.element(screen.getByRole('button', { name: 'Fruit', exact: true })).toBeVisible()
    expect(header).toHaveBeenCalledWith({ column: columns[1] })
    for (const cell of screen.container.querySelectorAll('tbody tr td:nth-child(2)'))
      expect(cell.classList.contains('text-end')).toBe(true)
    expectClassContract(screen.container)
  })

  test('non-sortable headers hide labels, expose slots and ignore a bound sort', async () => {
    const city: TableColumn = { key: 'city', label: 'City' }
    const header = vi.fn(({ column }: { column: TableColumn }) => h('span', column.label + ' slot'))
    const screen = await render(TTable, {
      props: {
        columns: [{ key: 'name', label: 'Fruit', hideLabel: true }, city],
        rows,
        sort: { key: 'name', dir: 'asc' },
      },
      slots: { 'header-city': header },
    })
    expect(element(screen.container, 'th .visually-hidden').textContent).toBe('Fruit')
    expect(element(screen.container, 'th:last-child').textContent).toBe('City slot')
    expect(header).toHaveBeenCalledWith({ column: city })
    expect(screen.container.querySelector('th button, [aria-sort], .asc, .desc')).toBeNull()
    expectClassContract(screen.container)
  })

  test('uncontrolled sorting cycles, switches columns and never reorders rows', async () => {
    const update = vi.fn()
    const screen = await render(TTable, { props: { columns, rows, 'onUpdate:sort': update } })
    const fruit = screen.getByRole('button', { name: 'Fruit', exact: true })
    const amount = screen.getByRole('button', { name: 'Amount', exact: true })
    expect(fruit.element().matches('button.table-sort[type="button"]')).toBe(true)
    expect(screen.container.querySelector('th:last-child button')).toBeNull()
    expect(screen.container.querySelector('[aria-sort]')).toBeNull()
    for (const [dir, aria] of [
      ['asc', 'ascending'],
      ['desc', 'descending'],
      [null, null],
    ] as const) {
      await fruit.click()
      expect(update).toHaveBeenLastCalledWith(dir ? { key: 'name', dir } : null)
      expect(fruit.element().getAttribute('class')).toBe(dir ? `table-sort ${dir}` : 'table-sort')
      expect(fruit.element().closest('th')?.getAttribute('aria-sort')).toBe(aria)
      expect(screen.container.querySelectorAll('th[aria-sort]').length).toBe(dir ? 1 : 0)
      expect(dataText(screen.container)).toEqual(['Pear', 'Apple'])
      expectClassContract(screen.container)
    }
    await fruit.click()
    await amount.click()
    expect(update).toHaveBeenLastCalledWith({ key: 'amount', dir: 'asc' })
    expect(fruit.element().closest('th')?.hasAttribute('aria-sort')).toBe(false)
    expect(amount.element().closest('th')?.getAttribute('aria-sort')).toBe('ascending')
    expect(screen.container.querySelectorAll('th[aria-sort]')).toHaveLength(1)
    expect(update).toHaveBeenCalledTimes(5)
  })

  test('native sort keyboard activation and bound parent updates reflect the model', async () => {
    const sort = ref<TableSort | null>(null)
    const update = vi.fn((value: TableSort | null) => {
      sort.value = value
    })
    const screen = await render({
      render: () => h(TTable, { columns, rows, sort: sort.value, 'onUpdate:sort': update }),
    })
    const button = screen.getByRole('button', { name: 'Fruit', exact: true })
    button.element().focus()
    await userEvent.keyboard('{Enter}')
    expect(update).toHaveBeenCalledExactlyOnceWith({ key: 'name', dir: 'asc' })
    await userEvent.keyboard(' ')
    expect(update).toHaveBeenCalledTimes(2)
    expect(sort.value).toEqual({ key: 'name', dir: 'desc' })
    sort.value = { key: 'amount', dir: 'desc' }
    await nextTick()
    expect(element(screen.container, 'th:nth-child(2)').getAttribute('aria-sort')).toBe('descending')
    expect(element(screen.container, 'th:nth-child(2) button').className).toBe('table-sort desc')
    expect(button.element().getAttribute('class')).toBe('table-sort')
    expect(dataText(screen.container)).toEqual(['Pear', 'Apple'])
    expectClassContract(screen.container)
  })

  test('loading uses one colspan status row, hides data and clears busy on ready', async () => {
    const state = ref<AsyncState>('loading')
    const screen = await render({
      render: () => h(TTable, { columns, rows, state: state.value, keepContent: true }),
    })
    expect(screen.container.querySelectorAll('tbody tr')).toHaveLength(1)
    expect(element(screen.container, 'tbody tr').children).toHaveLength(1)
    expect(element(screen.container, 'td').getAttribute('colspan')).toBe('3')
    expect(screen.container.querySelector('.placeholder-glow')).not.toBeNull()
    expect(element(screen.container, 'table').getAttribute('aria-busy')).toBe('true')
    expect(screen.container.textContent).not.toContain('Pear')
    expectClassContract(screen.container)
    state.value = 'ready'
    await nextTick()
    expect(screen.container.querySelector('.placeholder-glow')).toBeNull()
    expect(element(screen.container, 'table').hasAttribute('aria-busy')).toBe(false)
    expect(dataText(screen.container)).toEqual(['Pear', 'Apple'])
    expectClassContract(screen.container)
  })

  test.each(['loading', 'error'] as const)('%s with no rows retains its explicit state', async (state) => {
    const screen = await render(TTable, {
      props: { columns, rows: [], state, error: 'Could not load fruit.' },
    })
    expect(screen.container.querySelectorAll('tbody tr')).toHaveLength(1)
    expect(screen.container.textContent).not.toContain('No results')
    expect(screen.container.querySelector('.placeholder-glow') !== null).toBe(state === 'loading')
    expect(screen.container.querySelector('[role="alert"]') !== null).toBe(state === 'error')
    if (state === 'error')
      expect(element(screen.container, '[role="alert"]').textContent).toContain('Could not load fruit.')
    expectClassContract(screen.container)
  })

  test('empty fallbacks, props and forwarded optional slots preserve defaults', async () => {
    const screen = await render(TTable, { props: { columns: [], rows: [] } })
    expect(element(screen.container, '.empty-title').textContent).toBe('No results')
    expect(element(screen.container, 'td').getAttribute('colspan')).toBe('1')
    expect(screen.container.querySelector('.empty-img, .empty-action')).toBeNull()
    expectClassContract(screen.container)
    const custom = await render(TTable, {
      props: { columns, rows, state: 'empty', emptyTitle: 'No fruit', emptyText: 'Add fruit.' },
      slots: { illustration: () => h('span', 'Picture'), 'empty-action': () => h('button', 'Add') },
    })
    expect(element(custom.container, '.empty-title').textContent).toBe('No fruit')
    expect(element(custom.container, '.empty-subtitle').textContent).toBe('Add fruit.')
    expect(element(custom.container, '.empty-img').textContent).toBe('Picture')
    expect(element(custom.container, '.empty-action').textContent).toBe('Add')
    expect(custom.container.textContent).not.toContain('Pear')
    expectClassContract(custom.container)
    const replaced = await render(TTable, {
      props: { columns, rows: [] },
      slots: { empty: () => h('p', 'Nothing here') },
    })
    expect(replaced.container.textContent).toContain('Nothing here')
    expect(replaced.container.querySelector('.empty')).toBeNull()
    expectClassContract(replaced.container)
  })

  test('error retry is re-emitted once, retrying blocks it, and kept rows follow the alert', async () => {
    const keepContent = ref(false)
    const retrying = ref(false)
    const state = ref<AsyncState>('error')
    const retry = vi.fn()
    const screen = await render({
      render: () =>
        h(TTable, {
          columns,
          rows,
          state: state.value,
          error: 'Could not load fruit.',
          keepContent: keepContent.value,
          retrying: retrying.value,
          onRetry: retry,
        }),
    })
    expect(element(screen.container, '[role="alert"]').textContent).toContain('Could not load fruit.')
    expect(screen.container.querySelectorAll('tbody tr')).toHaveLength(1)
    await screen.getByRole('button', { name: 'Retry', exact: true }).click()
    expect(retry).toHaveBeenCalledExactlyOnceWith()
    retrying.value = true
    keepContent.value = true
    await nextTick()
    // A native DOM click still reaches an aria-disabled button's handler.
    const nativeButton = screen.getByRole('button', { name: 'Retry', exact: true }).element()
    if (!(nativeButton instanceof HTMLButtonElement)) throw new Error('Missing retry button')
    nativeButton.click()
    expect(retry).toHaveBeenCalledTimes(1)
    expect(dataText(screen.container).slice(1)).toEqual(['Pear', 'Apple'])
    expect(element(screen.container, 'tbody tr:first-child [role="alert"]')).toBeDefined()
    expectClassContract(screen.container)
    state.value = 'ready'
    await nextTick()
    expect(screen.container.querySelector('[role="alert"]')).toBeNull()
    expect(element(screen.container, 'table').hasAttribute('aria-busy')).toBe(false)
  })

  test('clickable rows are tab stops and emit only for cell clicks and row Enter', async () => {
    const click = vi.fn()
    const screen = await render({
      render: () =>
        h('div', [
          h('button', 'Before'),
          h(TTable, {
            columns: [{ key: 'name', label: 'Fruit' }],
            rows,
            clickableRows: true,
            onRowClick: click,
          }),
        ]),
    })
    screen.getByRole('button', { name: 'Before' }).element().focus()
    await userEvent.tab()
    const row = element(screen.container, 'tbody tr')
    expect(document.activeElement).toBe(row)
    expect(row.getAttribute('tabindex')).toBe('0')
    expect(row.className).toBe('cursor-pointer')
    expect(element(screen.container, 'table').classList.contains('table-hover')).toBe(true)
    for (const tr of screen.container.querySelectorAll('tbody tr'))
      expect(tr.getAttribute('tabindex')).toBe('0')
    await userEvent.click(element(screen.container, 'tbody tr:nth-child(2) td'))
    expect(click).toHaveBeenCalledExactlyOnceWith(rows[1], 1)
    expect(click.mock.calls[0]?.[0]).toBe(rows[1])
    row.focus()
    await userEvent.keyboard('{Enter}')
    expect(click).toHaveBeenLastCalledWith(rows[0], 0)
    expect(click).toHaveBeenCalledTimes(2)
    row.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', repeat: true, bubbles: true }))
    expect(click).toHaveBeenCalledTimes(2)
    await userEvent.keyboard('{Control>}{Enter}{/Control}')
    for (const flag of ['metaKey', 'altKey', 'shiftKey', 'isComposing'] as const)
      row.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, [flag]: true }))
    expect(click).toHaveBeenCalledTimes(2)
    await userEvent.keyboard(' {ArrowDown}')
    expect(click).toHaveBeenCalledTimes(2)
    const space = new KeyboardEvent('keydown', { key: ' ', bubbles: true, cancelable: true })
    row.dispatchEvent(space)
    expect(space.defaultPrevented).toBe(false)
    expectClassContract(screen.container)
  })

  test('inner controls own clicks and Enter; plain rows are inert', async () => {
    const click = vi.fn()
    const screen = await render(TTable, {
      props: {
        columns: [{ key: 'name', label: 'Fruit' }],
        rows: [pear],
        clickableRows: true,
        onRowClick: click,
      },
      slots: {
        'cell-name': () => [
          h('button', [h('span', 'Choose')]),
          h('a', { href: '#fruit' }, 'Fruit link'),
          h('input', { type: 'checkbox', 'aria-label': 'Select fruit' }),
          h('select', { 'aria-label': 'Colour' }, [h('option', 'Green')]),
          h('textarea', { 'aria-label': 'Notes' }),
          h('label', 'Fruit label'),
          h('details', [h('summary', 'Details')]),
          h('span', { contenteditable: 'true' }, 'Edit'),
          ...[
            'button',
            'link',
            'menuitem',
            'checkbox',
            'switch',
            'radio',
            'tab',
            'option',
            'menuitemcheckbox',
            'menuitemradio',
            'combobox',
            'slider',
            'spinbutton',
            'textbox',
          ].map((role) => h('span', { role }, role)),
          h('span', { tabindex: '-1' }, 'Focusable'),
          h('span', { contenteditable: 'false' }, 'Plain content'),
        ],
      },
    })
    for (const control of screen.container.querySelectorAll(
      'td button span, td a, td input, td select, td textarea, td label, td summary, td [contenteditable="true"], td [role], td [tabindex]',
    ))
      await userEvent.click(control)
    screen.getByRole('button', { name: 'Choose' }).element().focus()
    await userEvent.keyboard('{Enter}')
    expect(click).not.toHaveBeenCalled()
    expectClassContract(screen.container)
    await userEvent.click(element(screen.container, '[contenteditable="false"]'))
    expect(click).toHaveBeenCalledExactlyOnceWith(pear, 0)
    click.mockClear()
    const plain = await render(TTable, { props: { columns, rows, onRowClick: click } })
    const row = element(plain.container, 'tbody tr')
    expect(element(plain.container, 'table').classList.contains('table-hover')).toBe(false)
    expect(row.hasAttribute('tabindex')).toBe(false)
    expect(row.hasAttribute('class')).toBe(false)
    await userEvent.click(row)
    row.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))
    expect(click).not.toHaveBeenCalled()
    expectClassContract(plain.container)
  })

  test('sticky headers stay at the scroll container top while plain headers scroll away', async () => {
    for (const stickyHeader of [true, false]) {
      const screen = await render({
        render: () =>
          h('div', { style: 'height: 150px; overflow: auto' }, [
            h(TTable, {
              columns,
              rows: Array.from({ length: 30 }, (_, index) => ({
                id: index,
                name: 'Pear',
                amount: index,
                city: 'Oslo',
              })),
              stickyHeader,
            }),
          ]),
      })
      const container = element(screen.container, ':scope > div')
      const header = element(container, 'thead')
      container.scrollTop = 200
      await new Promise(requestAnimationFrame)
      expect(container.scrollTop).toBeGreaterThan(0)
      const offset = header.getBoundingClientRect().top - container.getBoundingClientRect().top
      if (stickyHeader) {
        expect(Math.abs(offset)).toBeLessThanOrEqual(1)
        expect(header.className).toBe('sticky-top')
        const background = getComputedStyle(header).backgroundColor
        expect(background).not.toBe('transparent')
        // Modern rgb/oklab/color forms use a slash; legacy rgba uses a fourth comma part.
        const alpha = background.includes('/')
          ? background.split('/')[1]?.replace(')', '').trim()
          : /^(?:rgba|rgb)\(/.test(background) && background.split(',').length === 4
            ? background.split(',')[3]?.replace(')', '').trim()
            : undefined
        expect(alpha === undefined ? 1 : alpha.endsWith('%') ? parseFloat(alpha) / 100 : Number(alpha)).toBe(
          1,
        )
      } else {
        expect(offset).toBeLessThan(-100)
      }
      expectClassContract(screen.container)
    }
  })

  test('sticky headers hit-test above active row buttons', async () => {
    const screen = await render({
      render: () =>
        h('div', { style: 'height: 150px; overflow: auto' }, [
          h(
            TTable,
            {
              columns: [{ key: 'name', label: 'Fruit' }],
              rows: Array.from({ length: 30 }, (_, id) => ({ id, name: 'Pear' })),
              stickyHeader: true,
            },
            {
              'cell-name': () =>
                h('div', { class: 'btn-group' }, [h('button', { class: 'btn active' }, 'On')]),
            },
          ),
        ]),
    })
    const container = element(screen.container, ':scope > div')
    const header = element(container, 'thead')
    container.scrollTop = 200
    await new Promise(requestAnimationFrame)
    expect(container.scrollTop).toBeGreaterThan(0)
    const bounds = header.getBoundingClientRect()
    const button = [...container.querySelectorAll('tbody button')].find((candidate) => {
      const rect = candidate.getBoundingClientRect()
      return rect.top < bounds.bottom && rect.bottom > bounds.top
    })
    if (!button) throw new Error('Missing row button overlapping the sticky header')
    const rect = button.getBoundingClientRect()
    const x = (Math.max(rect.left, bounds.left) + Math.min(rect.right, bounds.right)) / 2
    const y = (Math.max(rect.top, bounds.top) + Math.min(rect.bottom, bounds.bottom)) / 2
    expect(header.contains(document.elementFromPoint(x, y))).toBe(true)
    expectClassContract(screen.container)
  })

  test.each([true, false])('card=%s controls wrappers, attributes and optional regions', async (card) => {
    const screen = await render(TTable, {
      props: { columns, rows, card, responsive: true, stickyHeader: true, id: 'fruit-table' },
      slots: { toolbar: () => h('p', 'Fruit list'), footer: () => h('p', 'Two fruits') },
    })
    const root = element(screen.container, ':scope > div')
    expect(root.id).toBe('fruit-table')
    expect(root.className).toBe(card ? 'card' : '')
    expect(root.children[0]?.className).toBe(card ? 'card-header' : 'mb-3')
    expect(root.children[2]?.className).toBe(card ? 'card-footer' : 'mt-3')
    expect(element(root, '.table-responsive').firstElementChild?.tagName).toBe('TABLE')
    expect(element(root, 'table').classList.contains('card-table')).toBe(card)
    expect(element(root, 'thead').className).toBe('sticky-top')
    expectClassContract(root)
    const bare = await render(TTable, { props: { columns, rows } })
    const bareRoot = element(bare.container, ':scope > div')
    expect(bareRoot.hasAttribute('class')).toBe(false)
    expect(bareRoot.children).toHaveLength(1)
    expect(bareRoot.firstElementChild?.tagName).toBe('TABLE')
    expect(element(bareRoot, 'thead').hasAttribute('class')).toBe(false)
    expectClassContract(bareRoot)
  })

  test('row keys separate real string and number ids from index fallbacks', async () => {
    const first = { id: 1, name: 'Pear' }
    const second = { id: 2, name: 'Apple' }
    const total = { name: 'Total' }
    const data = ref<readonly object[]>([first, second, total])
    const screen = await render({ render: () => h(TTable, { columns, rows: data.value }) })
    const originalRows = [...screen.container.querySelectorAll('tbody tr')]
    data.value = [second, first, total]
    await nextTick()
    expect(element(screen.container, 'tbody tr:first-child')).toBe(originalRows[1])
    expect(element(screen.container, 'tbody tr:nth-child(2)')).toBe(originalRows[0])
    expect(element(screen.container, 'tbody tr:last-child')).toBe(originalRows[2])
    data.value = [total, second, first]
    await nextTick()
    // Index fallbacks track positions; real ids retain identity even across a fallback's old position.
    expect(element(screen.container, 'tbody tr:nth-child(2)')).toBe(originalRows[1])
    expect(element(screen.container, 'tbody tr:last-child')).toBe(originalRows[0])
    expect(dataText(screen.container)).toEqual(['Total', 'Apple', 'Pear'])
    const stringId = { id: '1', name: 'Plum' }
    data.value = [first, stringId, total]
    await nextTick()
    const numericRow = element(screen.container, 'tbody tr:first-child')
    const stringRow = element(screen.container, 'tbody tr:nth-child(2)')
    data.value = [stringId, first, total]
    await nextTick()
    expect(element(screen.container, 'tbody tr:first-child')).toBe(stringRow)
    expect(element(screen.container, 'tbody tr:nth-child(2)')).toBe(numericRow)
    data.value = [{ id: {}, name: 'Lime' }, { name: 'Plum' }]
    await nextTick()
    const fallbackRow = element(screen.container, 'tbody tr:first-child')
    data.value = [{ name: 'Plum' }, { id: {}, name: 'Lime' }]
    await nextTick()
    expect(element(screen.container, 'tbody tr:first-child')).toBe(fallbackRow)
    expect(dataText(screen.container)).toEqual(['Plum', 'Lime'])
    expectClassContract(screen.container)
  })

  test('toolbar dropdown items hit-test above a sticky header without sorting', async () => {
    const update = vi.fn()
    const select = vi.fn()
    const screen = await render(TTable, {
      props: { columns, rows, card: true, stickyHeader: true, 'onUpdate:sort': update },
      slots: {
        toolbar: () =>
          h(
            TDropdown,
            { label: 'Fruit actions' },
            {
              default: () => [
                h(TDropdownItem, { onSelect: select }, () => 'Choose fruit'),
                h(TDropdownItem, null, () => 'Copy fruit'),
              ],
            },
          ),
      },
    })
    await screen.getByRole('button', { name: 'Fruit actions' }).click()
    await expect.poll(() => document.querySelector('[role="menu"]')).not.toBeNull()
    const menu = element(document, '[role="menu"]')
    expect(screen.container.contains(menu)).toBe(false)
    const header = element(screen.container, 'thead')
    const first = element(menu, '[role="menuitem"]')
    await expect
      .poll(() => {
        const itemBox = first.getBoundingClientRect()
        const headerBox = header.getBoundingClientRect()
        const x = itemBox.x + itemBox.width / 2
        const y = itemBox.y + itemBox.height / 2
        return x > headerBox.left && x < headerBox.right && y > headerBox.top && y < headerBox.bottom
      })
      .toBe(true)
    for (const item of menu.querySelectorAll('[role="menuitem"]')) {
      await expect
        .poll(() => {
          const box = item.getBoundingClientRect()
          return item.contains(document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2))
        })
        .toBe(true)
    }
    await userEvent.click(first)
    expect(select).toHaveBeenCalledOnce()
    expect(update).not.toHaveBeenCalled()
    expectClassContract(screen.container)
  })

  test('row actions escape a narrow responsive card and remain hit-testable', async () => {
    const click = vi.fn()
    const screen = await render({
      render: () =>
        h('div', { style: 'width: 200px' }, [
          h(
            TTable,
            {
              columns: [...columns, { key: 'actions', label: 'Actions' }],
              rows: [pear],
              card: true,
              responsive: true,
              clickableRows: true,
              onRowClick: click,
            },
            {
              'cell-actions': () =>
                h(TRowActions, {
                  label: 'Fruit actions',
                  items: [
                    { key: 'copy', label: 'Copy' },
                    { key: 'remove', label: 'Remove' },
                  ],
                }),
            },
          ),
        ]),
    })
    await screen.getByRole('button', { name: 'Fruit actions' }).click()
    await expect.poll(() => document.querySelector('[role="menu"]')).not.toBeNull()
    const menu = element(document, '[role="menu"]')
    expect(menu.closest('.table-responsive')).toBeNull()
    await expect
      .poll(() => {
        const box = menu.getBoundingClientRect()
        return box.left >= 0 && box.top >= 0 && box.right <= innerWidth && box.bottom <= innerHeight
      })
      .toBe(true)
    for (const item of menu.querySelectorAll('[role="menuitem"]')) {
      await expect
        .poll(() => {
          const box = item.getBoundingClientRect()
          return item.contains(document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2))
        })
        .toBe(true)
    }
    expect(click).not.toHaveBeenCalled()
    expectClassContract(screen.container)
    expectClassContract(menu)
  })

  test.each(['ready', 'sorted', 'loading', 'empty', 'error', 'clickable', 'card', 'responsive'] as const)(
    '%s axe and class contract',
    async (variant) => {
      const state = variant === 'loading' || variant === 'empty' || variant === 'error' ? variant : 'ready'
      const screen = await render({
        render: () =>
          h('main', [
            h(
              TTable,
              {
                columns:
                  variant === 'responsive'
                    ? ['name', 'amount', 'city', 'colour'].map((key) => ({ key, label: key }))
                    : columns,
                rows:
                  variant === 'responsive'
                    ? [{ name: 'Passionfruit', amount: 20, city: 'Copenhagen', colour: 'Purple' }]
                    : rows,
                style: variant === 'responsive' ? 'width: 200px' : undefined,
                responsive: variant === 'responsive',
                state,
                sort: variant === 'sorted' ? { key: 'name', dir: 'asc' } : null,
                clickableRows: variant === 'clickable',
                card: variant === 'card',
              },
              variant === 'card' ? { toolbar: () => h('p', 'Fruit list') } : {},
            ),
          ]),
      })
      if (variant === 'responsive') {
        const wrapper = element(screen.container, '.table-responsive')
        expect(wrapper.scrollWidth).toBeGreaterThan(wrapper.clientWidth)
        expect(wrapper.getAttribute('tabindex')).toBe('0')
        expect(wrapper.tabIndex).toBe(0)
      }
      expectClassContract(screen.container)
      // Upstream Tabler's palette is outside this behaviour sweep; theme work owns contrast.
      await expectNoAxeViolations(screen.container, { rules: { 'color-contrast': { enabled: false } } })
    },
  )
})
