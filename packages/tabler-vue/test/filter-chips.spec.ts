import { userEvent } from 'vitest/browser'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { cleanup, render } from 'vitest-browser-vue'
import { h, ref } from 'vue'
import { TFilterChips, type FilterField, type FilterClause } from '../src/index'
import { expectNoAxeViolations } from './support/axe'
import { expectClassContract } from './support/class-contract'

const fields: FilterField[] = [
  { key: 'name', label: 'Name', type: 'text' },
  { key: 'amount', label: 'Amount', type: 'number' },
  { key: 'created', label: 'Created', type: 'date' },
  {
    key: 'status',
    label: 'Status',
    type: 'enum',
    options: [
      { value: 'draft', label: 'Draft' },
      { value: 'ready', label: 'Ready' },
    ],
  },
  { key: 'archived', label: 'Archived', type: 'presence' },
]
function element(selector: string): HTMLElement {
  const node = document.querySelector(selector)
  if (!(node instanceof HTMLElement)) throw new Error(`Missing element: ${selector}`)
  return node
}
async function mount(initial: FilterClause[] = [], customFields = fields) {
  const clauses = ref(initial)
  const changed = vi.fn()
  const screen = await render({
    render: () =>
      h(TFilterChips, {
        fields: customFields,
        modelValue: clauses.value,
        'onUpdate:modelValue': (value: FilterClause[]) => {
          clauses.value = value
          changed(value)
        },
      }),
  })
  return { screen, clauses, changed }
}
async function closed() {
  await expect.poll(() => document.querySelector('[role="dialog"]')).toBeNull()
}
async function opened(): Promise<HTMLElement> {
  await expect.poll(() => document.querySelector('[role="dialog"]')).not.toBeNull()
  return element('[role="dialog"]')
}
async function focused(target: Element) {
  await expect.poll(() => document.activeElement).toBe(target)
}

describe.each(['light', 'dark'])('%s filter chips', (theme) => {
  beforeEach(() => {
    document.documentElement.setAttribute('data-bs-theme', theme)
  })
  afterEach(() => {
    cleanup()
    document.documentElement.removeAttribute('data-bs-theme')
  })
  test('8 adds a numeric between clause, validates and focuses its chip', async () => {
    const { screen, clauses, changed } = await mount()
    await screen.getByRole('button', { name: 'Add filter', exact: true }).click()
    expect((await opened()).matches('.dropdown-menu.dropdown-menu-card')).toBe(true)
    await focused(screen.getByRole('combobox', { name: 'Field', exact: true }).element())
    await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Field', exact: true }), 'amount')
    await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Condition' }), 'between')
    const apply = screen.getByRole('button', { name: 'Apply', exact: true })
    await expect.element(apply).toBeDisabled()
    expect(document.querySelectorAll('input[type="number"]').length).toBe(2)
    await userEvent.fill(screen.getByRole('spinbutton', { name: 'Value', exact: true }), '15')
    await expect.element(apply).toBeDisabled()
    await userEvent.fill(screen.getByRole('spinbutton', { name: 'and', exact: true }), '10')
    await expect.element(apply).toBeDisabled()
    await userEvent.fill(screen.getByRole('spinbutton', { name: 'Value', exact: true }), '5')
    await apply.click()
    expect(clauses.value).toEqual([{ field: 'amount', op: 'between', value: 5, value2: 10 }])
    expect(changed).toHaveBeenCalledOnce()
    await closed()
    await focused(screen.getByRole('button', { name: 'Amount between 5 and 10', exact: true }).element())
  })
  test('9 inputs and conditions follow each field type; presence has no value keys', async () => {
    const { screen, clauses } = await mount()
    await screen.getByRole('button', { name: 'Add filter', exact: true }).click()
    const field = screen.getByRole('combobox', { name: 'Field', exact: true })
    expect(document.querySelectorAll('input[type="text"]').length).toBe(1)
    await expect.element(screen.getByRole('button', { name: 'Apply', exact: true })).toBeDisabled()
    await userEvent.selectOptions(field, 'amount')
    expect(document.querySelectorAll('input[type="number"]').length).toBe(1)
    await userEvent.selectOptions(field, 'created')
    expect(document.querySelectorAll('input[type="date"]').length).toBe(1)
    expect(
      [...screen.getByRole('combobox', { name: 'Condition' }).element().querySelectorAll('option')].map(
        (n) => n.textContent,
      ),
    ).toEqual(['is', 'after', 'before', 'between'])
    await userEvent.selectOptions(field, 'status')
    const value = screen.getByRole('combobox', { name: 'Value', exact: true })
    expect([...value.element().querySelectorAll('option')].map((n) => n.textContent)).toEqual([
      '',
      'Draft',
      'Ready',
    ])
    await expect.element(screen.getByRole('button', { name: 'Apply', exact: true })).toBeDisabled()
    await userEvent.selectOptions(field, 'archived')
    expect(document.querySelector('[role="dialog"] input')).toBeNull()
    expect(document.querySelectorAll('[role="dialog"] select').length).toBe(2)
    await screen.getByRole('button', { name: 'Apply', exact: true }).click()
    expect(clauses.value).toEqual([{ field: 'archived', op: 'present' }])
    expect(Object.hasOwn(clauses.value[0] ?? {}, 'value')).toBe(false)
  })
  test('10 used fields are excluded and the last add focuses its chip with disabled add', async () => {
    const { screen } = await mount(
      [{ field: 'name', op: 'contains', value: 'draft' }],
      fields.filter((field) => field.key === 'name' || field.key === 'archived'),
    )
    await screen.getByRole('button', { name: 'Add filter', exact: true }).click()
    const options = screen
      .getByRole('combobox', { name: 'Field', exact: true })
      .element()
      .querySelectorAll('option')
    expect([...options].map((n) => n.value)).toEqual(['archived'])
    await screen.getByRole('button', { name: 'Apply', exact: true }).click()
    await closed()
    await expect.element(screen.getByRole('button', { name: 'Add filter', exact: true })).toBeDisabled()
    await focused(screen.getByRole('button', { name: 'Archived is set', exact: true }).element())
  })
  test('11 edit copies the array and clause, replaces in place, preserves unknowns and restores focus', async () => {
    const initial: FilterClause[] = [
      { field: 'unknown', op: 'eq', value: 'kept' },
      { field: 'name', op: 'contains', value: 'old' },
      { field: 'status', op: 'eq', value: 'draft' },
    ]
    const { screen, clauses } = await mount(initial)
    const oldArray = clauses.value
    const oldClause = oldArray[1]
    await screen.getByRole('button', { name: 'Name contains old', exact: true }).click()
    expect(document.querySelectorAll('[role="dialog"] select').length).toBe(1)
    await expect.element(screen.getByRole('combobox', { name: 'Condition' })).toHaveValue('contains')
    await expect.element(screen.getByRole('textbox', { name: 'Value', exact: true })).toHaveValue('old')
    await userEvent.fill(screen.getByRole('textbox', { name: 'Value', exact: true }), ' new ')
    await screen.getByRole('button', { name: 'Apply', exact: true }).click()
    expect(clauses.value).toEqual([initial[0], { field: 'name', op: 'contains', value: 'new' }, initial[2]])
    expect(clauses.value).not.toBe(oldArray)
    expect(clauses.value[1]).not.toBe(oldClause)
    expect(oldArray[1]).toEqual({ field: 'name', op: 'contains', value: 'old' })
    await closed()
    await focused(screen.getByRole('button', { name: 'Name contains new', exact: true }).element())
  })
  test('12 removal focuses next, previous and add; unknowns survive; clear empties everything', async () => {
    const { screen, clauses } = await mount([
      { field: 'unknown', op: 'eq', value: 'kept' },
      { field: 'name', op: 'contains', value: 'draft' },
      { field: 'amount', op: 'eq', value: 5 },
      { field: 'archived', op: 'present' },
    ])
    await screen.getByRole('button', { name: 'Remove filter: Amount is 5', exact: true }).click()
    await focused(screen.getByRole('button', { name: 'Archived is set', exact: true }).element())
    expect(clauses.value.map((c) => c.field)).toEqual(['unknown', 'name', 'archived'])
    await screen.getByRole('button', { name: 'Remove filter: Archived is set', exact: true }).click()
    await focused(screen.getByRole('button', { name: 'Name contains draft', exact: true }).element())
    await screen.getByRole('button', { name: 'Remove filter: Name contains draft', exact: true }).click()
    await focused(screen.getByRole('button', { name: 'Add filter', exact: true }).element())
    expect(clauses.value).toEqual([{ field: 'unknown', op: 'eq', value: 'kept' }])
    expect(screen.container.textContent).not.toContain('Clear all')
    clauses.value = [...clauses.value, { field: 'name', op: 'eq', value: 'draft' }]
    await screen.getByRole('button', { name: 'Clear all', exact: true }).click()
    expect(clauses.value).toEqual([])
    await focused(screen.getByRole('button', { name: 'Add filter', exact: true }).element())
    expect(screen.container.textContent).not.toContain('Clear all')
  })
  test('incoming duplicate fields show only the first chip and survive other edits and removals', async () => {
    const first: FilterClause = { field: 'name', op: 'contains', value: 'first' }
    const duplicate: FilterClause = { field: 'name', op: 'eq', value: 'later' }
    const { screen, clauses, changed } = await mount([
      first,
      duplicate,
      { field: 'amount', op: 'eq', value: 5 },
    ])
    expect(screen.container.querySelectorAll('.tag').length).toBe(2)
    expect(screen.container.textContent).toContain('Name contains first')
    expect(screen.container.textContent).not.toContain('Name is later')
    await screen.getByRole('button', { name: 'Name contains first', exact: true }).click()
    await userEvent.fill(screen.getByRole('textbox', { name: 'Value', exact: true }), 'updated')
    await screen.getByRole('button', { name: 'Apply', exact: true }).click()
    await closed()
    expect(clauses.value[1]).toEqual(duplicate)
    await screen.getByRole('button', { name: 'Remove filter: Amount is 5', exact: true }).click()
    expect(changed).toHaveBeenLastCalledWith([{ field: 'name', op: 'contains', value: 'updated' }, duplicate])
    await screen.getByRole('button', { name: 'Clear all', exact: true }).click()
    expect(clauses.value).toEqual([])
  })
  test.each(['constructor', '__proto__'])(
    'unsupported field type %s opens with no conditions and disabled Apply',
    async (type) => {
      const { screen } = await mount([], [{ key: 'name', label: 'Name', type: type as never }])
      await screen.getByRole('button', { name: 'Add filter', exact: true }).click()
      expect(
        screen.getByRole('combobox', { name: 'Condition' }).element().querySelectorAll('option').length,
      ).toBe(0)
      await expect.element(screen.getByRole('button', { name: 'Apply', exact: true })).toBeDisabled()
    },
  )
  test('13 Escape restores the trigger; internal Tab reaches controls before exiting', async () => {
    const { screen } = await mount([{ field: 'name', op: 'contains', value: 'draft' }])
    const trigger = screen.getByRole('button', { name: 'Name contains draft', exact: true })
    await trigger.click()
    await userEvent.keyboard('{Escape}')
    await closed()
    await focused(trigger.element())
    await screen.getByRole('button', { name: 'Add filter', exact: true }).click()
    await focused(screen.getByRole('combobox', { name: 'Field', exact: true }).element())
    await userEvent.keyboard('{Tab}')
    await focused(screen.getByRole('combobox', { name: 'Condition' }).element())
    await userEvent.keyboard('{Tab}')
    await focused(screen.getByRole('spinbutton', { name: 'Value', exact: true }).element())
    expect(document.querySelector('[role="dialog"]')).not.toBeNull()
    await userEvent.fill(screen.getByRole('spinbutton', { name: 'Value', exact: true }), '5')
    await userEvent.keyboard('{Tab}')
    await focused(screen.getByRole('button', { name: 'Apply', exact: true }).element())
    await userEvent.keyboard('{Tab}')
    await closed()
    await focused(screen.getByRole('button', { name: 'Clear all', exact: true }).element())
  })
  test('number-first editors preserve date and numeric-looking text strings', async () => {
    const initial: FilterClause = { field: 'name', op: 'eq', value: 'saved' }
    const { screen, changed } = await mount(
      [initial],
      [...fields, { key: 'title', label: 'Title', type: 'text' }],
    )
    const add = screen.getByRole('button', { name: 'Add filter', exact: true })
    await add.click()
    await expect.element(screen.getByRole('combobox', { name: 'Field', exact: true })).toHaveValue('amount')
    await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Field', exact: true }), 'created')
    await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Condition' }), 'eq')
    await userEvent.fill(screen.getByLabelText('Value', { exact: true }), '2024-01-05')
    const apply = screen.getByRole('button', { name: 'Apply', exact: true })
    await expect.element(apply).toBeEnabled()
    await apply.click()
    const date: FilterClause = { field: 'created', op: 'eq', value: '2024-01-05' }
    expect(changed).toHaveBeenCalledExactlyOnceWith([initial, date])
    await closed()
    await add.click()
    await expect.element(screen.getByRole('combobox', { name: 'Field', exact: true })).toHaveValue('amount')
    await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Field', exact: true }), 'title')
    await userEvent.fill(screen.getByRole('textbox', { name: 'Value', exact: true }), '2024 report')
    await screen.getByRole('button', { name: 'Apply', exact: true }).click()
    expect(changed.mock.calls).toEqual([
      [[initial, date]],
      [[initial, date, { field: 'title', op: 'contains', value: '2024 report' }]],
    ])
  })
  test('a rejected add restores focus to Add filter', async () => {
    const changed = vi.fn()
    const screen = await render({
      render: () => h(TFilterChips, { fields, modelValue: [], 'onUpdate:modelValue': changed }),
    })
    const add = screen.getByRole('button', { name: 'Add filter', exact: true })
    await add.click()
    await userEvent.fill(screen.getByRole('textbox', { name: 'Value', exact: true }), 'draft')
    await screen.getByRole('button', { name: 'Apply', exact: true }).click()
    expect(changed).toHaveBeenCalledExactlyOnceWith([{ field: 'name', op: 'contains', value: 'draft' }])
    await closed()
    await focused(add.element())
    expect(screen.container.querySelector('.tag')).toBeNull()
  })
  test('unsupported inherited field type also opens safely in edit mode', async () => {
    const { screen } = await mount(
      [{ field: 'odd', op: 'eq', value: 'x' }],
      [{ key: 'odd', label: 'Odd', type: 'constructor' as never }],
    )
    await screen.getByRole('button', { name: 'Odd is x', exact: true }).click()
    expect(
      screen.getByRole('combobox', { name: 'Condition' }).element().querySelectorAll('option').length,
    ).toBe(0)
    await expect.element(screen.getByRole('button', { name: 'Apply', exact: true })).toBeDisabled()
  })
  test('a clause with a missing value has no undefined text or trailing space', async () => {
    const { screen } = await mount([{ field: 'name', op: 'eq' }])
    await expect
      .element(screen.getByRole('button', { name: 'Name is', exact: true }))
      .toHaveTextContent('Name is')
    expect(screen.container.querySelector('.tag button')?.textContent).toBe('Name is')
  })
  test('14 axe and class contract closed and with open editor', async () => {
    const { screen } = await mount([
      { field: 'name', op: 'contains', value: 'draft' },
      { field: 'status', op: 'eq', value: 'ready' },
    ])
    expectClassContract(screen.container)
    await screen.getByRole('button', { name: 'Add filter', exact: true }).click()
    const dialog = await opened()
    expectClassContract(screen.container)
    expectClassContract(dialog)
    // Upstream Tabler's palette is outside this behaviour sweep; theme work owns contrast.
    await expectNoAxeViolations(dialog, {
      rules: { 'color-contrast': { enabled: false } },
    })
    await expectNoAxeViolations(screen.container, {
      rules: { 'color-contrast': { enabled: false }, region: { enabled: false } },
    })
  })
})
