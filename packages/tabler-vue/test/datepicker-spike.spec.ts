import type Datepicker from '@tabler/core/js/src/datepicker'
import { userEvent } from 'vitest/browser'
import { afterEach, beforeEach, describe, expect, test } from 'vitest'
import { cleanup, render } from 'vitest-browser-vue'
import { h, ref } from 'vue'
import { TDropdown, TDropdownItem } from '../src/index'
import { loadDatepicker } from '../src/widgets/datepicker'
import type { TablerWidget, TablerWidgetClass } from '../src/widgets/use-tabler-widget'
import SpikeDatepicker from './fixtures/SpikeDatepicker.vue'
import { expectNoAxeViolations } from './support/axe'
import { expectClassContract } from './support/class-contract'

const host = window as Window & { VanillaCalendarPro?: unknown; bootstrap?: unknown }
const initialConfig = () => ({ selectedDates: ['2026-03-14'], dateFormat: 'iso' })

function element(selector: string): HTMLElement {
  const found = document.querySelector(selector)
  if (!(found instanceof HTMLElement)) throw new Error(`Missing element: ${selector}`)
  return found
}

function input(): HTMLInputElement {
  const found = document.querySelector('input')
  if (!(found instanceof HTMLInputElement)) throw new Error('Missing input')
  return found
}

async function mount(
  load?: () => Promise<
    TablerWidgetClass<TablerWidget & { getSelectedDates(): string[] }, Record<string, unknown>>
  >,
  initial: Record<string, unknown> = initialConfig(),
) {
  const fixture = ref<{ instance: Datepicker | null; error: unknown } | null>(null)
  const config = ref(initial)
  const changes: string[][] = []
  const view = await render({
    setup: () => () =>
      h(SpikeDatepicker, {
        ref: fixture,
        config: config.value,
        ...(load ? { load } : {}),
        onChange: (dates: string[]) => changes.push(dates),
      }),
  })
  await expect.poll(() => input().value).toBe('2026-03-14')
  return { view, fixture, config, changes, input: input() }
}

async function open(field = input()) {
  await userEvent.click(field)
  await expect.poll(() => document.querySelector('[data-vc="calendar"]')).not.toBeNull()
  await expect.poll(() => element('[data-vc="calendar"]').hasAttribute('data-vc-calendar-hidden')).toBe(false)
  await expect.element(element('[data-vc="calendar"]')).toBeVisible()
}

async function expectHidden() {
  await expect
    .poll(() => {
      const popup = element('[data-vc="calendar"]')
      return popup.hasAttribute('data-vc-calendar-hidden') && getComputedStyle(popup).pointerEvents === 'none'
    })
    .toBe(true)
}

async function pick() {
  await userEvent.click(element('[data-vc-date="2026-03-20"] [data-vc-date-btn]'))
  await expect.poll(() => input().value).toBe('2026-03-20')
}

async function openDropdown() {
  await render({
    render: () => h(TDropdown, { label: 'Actions' }, () => h(TDropdownItem, null, () => 'Copy')),
  })
  await userEvent.click(element('.dropdown-toggle'))
  await expect.poll(() => document.querySelector('[role="menu"]')).not.toBeNull()
  element('[role="menuitem"]').focus()
}

// Run both controls before any test imports Tabler: its document listeners persist for this file.
describe.each(['light', 'dark'])('%s dropdown before loading Tabler', (theme) => {
  test('Escape closes the dropdown before loadDatepicker (control)', async () => {
    document.documentElement.setAttribute('data-bs-theme', theme)
    try {
      await openDropdown()
      await userEvent.keyboard('{Escape}')
      await expect.poll(() => document.querySelector('[role="menu"]')).toBeNull()
    } finally {
      cleanup()
      document.documentElement.removeAttribute('data-bs-theme')
    }
  })
})

describe.each(['light', 'dark'])('%s datepicker spike', (theme) => {
  let previousGlobal: unknown
  beforeEach(() => {
    previousGlobal = host.VanillaCalendarPro
    delete host.VanillaCalendarPro
    document.documentElement.setAttribute('data-bs-theme', theme)
  })
  afterEach(() => {
    cleanup()
    if (previousGlobal === undefined) delete host.VanillaCalendarPro
    else host.VanillaCalendarPro = previousGlobal
    document.documentElement.removeAttribute('data-bs-theme')
  })

  test('after loadDatepicker dropdown Escape is not defaultPrevented and nothing throws', async () => {
    await loadDatepicker()
    await openDropdown()
    const event = new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true })
    const errors: ErrorEvent[] = []
    const onError = (error: ErrorEvent) => errors.push(error)
    window.addEventListener('error', onError)
    try {
      element('[role="menuitem"]').dispatchEvent(event)
      expect(event.defaultPrevented).toBe(false)
      expect(errors).toEqual([])
    } finally {
      window.removeEventListener('error', onError)
    }
  })

  test('after loadDatepicker Escape closes the dropdown', async () => {
    await loadDatepicker()
    await openDropdown()
    await userEvent.keyboard('{Escape}')
    await expect.poll(() => document.querySelector('[role="menu"]')).toBeNull()
  })

  test("after loadDatepicker a consumer's data-bs-toggle dropdown stays inert", async () => {
    await loadDatepicker()
    await render({
      // Negative probe: consumer markup must not arm Bootstrap's Dropdown Data API.
      render: () =>
        h('div', { class: 'dropdown' }, [
          h('button', { 'data-bs-toggle': 'dropdown', class: 'btn' }, 'Actions'),
          h('div', { class: 'dropdown-menu' }, 'Copy'),
        ]),
    })
    const button = element('.btn')
    const menu = element('.dropdown-menu')
    await userEvent.click(button)
    expect(menu.classList.contains('show')).toBe(false)
    expect(button.getAttribute('aria-expanded')).not.toBe('true')
  })

  test('opens and picks a date, emits the dates and hides the popup', async () => {
    const probe = await mount()
    await open()
    expect(element('[data-vc="calendar"]').getAttribute('data-vc-theme')).toBe(theme)
    await pick()
    expect(probe.changes).toEqual([['2026-03-20']])
    expect(probe.fixture.value?.instance?.getSelectedDates()).toEqual(['2026-03-20'])
    await expectHidden()
  })

  test('config recreate preserves the input node and owns only one popup', async () => {
    const probe = await mount()
    const DatepickerClass = await loadDatepicker()
    const old = DatepickerClass.getInstance(probe.input)
    expect(old).not.toBeNull()
    await open()
    probe.config.value = { selectedDates: ['2026-03-14'], dateFormat: 'DD.MM.YYYY' }
    await expect.poll(() => input().value).toBe('14.03.2026')
    expect(probe.input.isConnected).toBe(true)
    expect(input()).toBe(probe.input)
    expect(DatepickerClass.getInstance(probe.input)).toBe(probe.fixture.value?.instance)
    expect(DatepickerClass.getInstance(probe.input)).not.toBe(old)
    await open()
    expect(document.querySelectorAll('[data-vc="calendar"]')).toHaveLength(1)
  })

  test('unmount removes the popup and the registered instance', async () => {
    const probe = await mount()
    const DatepickerClass = await loadDatepicker()
    await open()
    await probe.view.unmount()
    expect(document.querySelector('[data-vc="calendar"]')).toBeNull()
    expect(DatepickerClass.getInstance(probe.input)).toBeNull()
    expect(probe.input.isConnected).toBe(false)
  })

  test('mount sets the calendar namespace without a bootstrap global', async () => {
    await mount()
    const calendar = await import('vanilla-calendar-pro')
    const installed = host.VanillaCalendarPro as typeof calendar
    expect(installed.Calendar.prototype).toBeInstanceOf(calendar.Calendar)
    expect(installed.months).toBe(calendar.months)
    expect(host.bootstrap).toBeUndefined()
  })

  test('loader preserves a page-provided global', async () => {
    const previous = host.VanillaCalendarPro
    const sentinel = { Calendar: function Calendar() {} }
    try {
      host.VanillaCalendarPro = sentinel
      await loadDatepicker()
      expect(host.VanillaCalendarPro).toBe(sentinel)
    } finally {
      if (previous === undefined) delete host.VanillaCalendarPro
      else host.VanillaCalendarPro = previous
    }
  })

  test('loader preserves a page global set while the calendar import is in flight', async () => {
    const loading = loadDatepicker()
    const sentinel = { Calendar: function Calendar() {} }
    host.VanillaCalendarPro = sentinel
    await loading
    expect(host.VanillaCalendarPro).toBe(sentinel)
  })

  test('open calendar has no axe violations', async () => {
    await mount()
    await open()
    // Region is a best-practice page rule, not WCAG: the calendar portals to body outside a provided layer;
    // landmarks are the page's responsibility, never the component's.
    await expectNoAxeViolations(
      document.body,
      { rules: { region: { enabled: false } } },
      { incomplete: true },
    )
  })

  test('fixture emits only classes in the class contract', async () => {
    const probe = await mount()
    await open()
    const root = probe.input.parentElement
    if (!root) throw new Error('Missing fixture root')
    expectClassContract(root)
  })
})
