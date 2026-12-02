import { userEvent } from 'vitest/browser'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { cleanup, render } from 'vitest-browser-vue'
import { h, nextTick, ref, shallowRef } from 'vue'
import { TDatepicker, TFormField, TModal } from '../src/index'
import { loadDatepicker, type DatepickerInstance } from '../src/widgets/datepicker'
import { expectNoAxeViolations } from './support/axe'
import { expectClassContract } from './support/class-contract'
import { bodyChildren, expectWidgetReleased } from './support/widget-lifecycle'

type Dates = string | string[] | null | undefined
const host = window as Window & { VanillaCalendarPro?: unknown }

function element(selector: string, root: ParentNode = document): HTMLElement {
  const found = root.querySelector(selector)
  if (!(found instanceof HTMLElement)) throw new Error(`Missing element: ${selector}`)
  return found
}
function field(root: ParentNode = document): HTMLInputElement {
  const found = root.querySelector('input')
  if (!(found instanceof HTMLInputElement)) throw new Error('Missing input')
  return found
}
function popup(): HTMLElement {
  return element('[data-vc="calendar"]')
}

async function loaded(input: HTMLInputElement) {
  const Datepicker = await loadDatepicker()
  await expect.poll(() => Datepicker.getInstance(input)).not.toBeNull()
  return Datepicker
}

async function renderDatepicker(initial: Dates = '2026-03-14', props: Record<string, unknown> = {}) {
  const model = shallowRef<Dates>(initial)
  const extra = shallowRef<Record<string, unknown>>(props)
  const screen = await render({
    setup: () => () =>
      h(TDatepicker, {
        modelValue: model.value,
        'onUpdate:modelValue': (value: Dates) => {
          model.value = value
        },
        format: 'iso',
        'aria-label': 'Date',
        ...extra.value,
      }),
  })
  const input = field(screen.container)
  const Datepicker = await loaded(input)
  return { screen, model, extra, input, Datepicker, root: screen.container }
}

async function open(input: HTMLInputElement) {
  await userEvent.click(input)
  await expect.poll(() => document.querySelector('[data-vc="calendar"]')).not.toBeNull()
  await expect.poll(() => popup().hasAttribute('data-vc-calendar-hidden')).toBe(false)
  await expect.element(popup()).toBeVisible()
}

function day(date: string): HTMLElement {
  return element(`[data-vc-date="${date}"] [data-vc-date-btn]`)
}

// The day's own button is what a click at its centre lands on.
async function expectClickable(button: HTMLElement) {
  await expect
    .poll(() => {
      const box = button.getBoundingClientRect()
      if (box.width === 0 || box.height === 0) return false
      const hit = document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2)
      return hit === button || (hit !== null && button.contains(hit))
    })
    .toBe(true)
}

async function expectClosed() {
  await expect
    .poll(() => {
      const found = document.querySelector('[data-vc="calendar"]')
      return found === null || found.hasAttribute('data-vc-calendar-hidden')
    })
    .toBe(true)
}

function themed(name: string, body: () => void): void {
  describe.each(['light', 'dark'])(`%s ${name}`, (theme) => {
    beforeEach(() => {
      document.documentElement.setAttribute('data-bs-theme', theme)
    })
    afterEach(() => {
      cleanup()
      vi.restoreAllMocks()
      document.documentElement.removeAttribute('data-bs-theme')
    })
    body()
  })
}

themed('datepicker', () => {
  test('renders a text field showing the model date', async () => {
    const { input, root } = await renderDatepicker()
    expect(input.type).toBe('text')
    expect(input.className).toBe('form-control')
    expect(input.getAttribute('autocomplete')).toBe('off')
    await expect.poll(() => input.value).toBe('2026-03-14')
    expectClassContract(root)
    await expectNoAxeViolations(root)
  })

  test('a picked day becomes the model and closes the popup', async () => {
    const { input, model, Datepicker } = await renderDatepicker()
    await open(input)
    await userEvent.click(day('2026-03-20'))
    await expect.poll(() => model.value).toBe('2026-03-20')
    expect(input.value).toBe('2026-03-20')
    const live = Datepicker.getInstance(input) as DatepickerInstance | null
    expect(live?.getSelectedDates()).toEqual(['2026-03-20'])
    await expectClosed()
  })

  test('a new model from the parent is shown without restarting the widget', async () => {
    const { input, model, Datepicker } = await renderDatepicker()
    const first = Datepicker.getInstance(input)
    model.value = '2026-05-02'
    await nextTick()
    await expect.poll(() => input.value).toBe('2026-05-02')
    expect(Datepicker.getInstance(input)).toBe(first)
    model.value = null
    await nextTick()
    await expect.poll(() => input.value).toBe('')
  })

  test('a parent value that is not YYYY-MM-DD counts as no date', async () => {
    const { input, model, Datepicker } = await renderDatepicker()
    model.value = 'not a date'
    await nextTick()
    await expect.poll(() => input.value).toBe('')
    const live = Datepicker.getInstance(input) as DatepickerInstance | null
    expect(live?.getSelectedDates()).toEqual([])
  })

  test('a typed date the format reads becomes the model', async () => {
    const { input, model } = await renderDatepicker()
    await userEvent.clear(input)
    await userEvent.type(input, '2026-07-04')
    input.dispatchEvent(new Event('change', { bubbles: true }))
    await expect.poll(() => model.value).toBe('2026-07-04')
  })

  test('a value that is not YYYY-MM-DD is ignored', async () => {
    const { input } = await renderDatepicker('14/03/2026')
    expect(input.value).toBe('')
  })

  test('range mode makes the model the first and last day', async () => {
    const { input, model } = await renderDatepicker(['2026-03-01', '2026-03-02'], { mode: 'range' })
    await open(input)
    await userEvent.click(day('2026-03-10'))
    await userEvent.click(day('2026-03-12'))
    await expect.poll(() => model.value).toEqual(['2026-03-10', '2026-03-12'])
  })

  test('multiple mode keeps an array of the picked days', async () => {
    const { input, model } = await renderDatepicker(['2026-03-14'], { mode: 'multiple' })
    await open(input)
    await userEvent.click(day('2026-03-16'))
    await expect.poll(() => model.value).toEqual(['2026-03-14', '2026-03-16'])
  })

  test('a new format restarts the widget on the same input with the current date', async () => {
    const { input, model, extra, Datepicker } = await renderDatepicker()
    const first = Datepicker.getInstance(input)
    model.value = '2026-04-01'
    await nextTick()
    extra.value = { format: 'DD.MM.YYYY' }
    await expect.poll(() => input.value).toBe('01.04.2026')
    expect(field()).toBe(input)
    expect(Datepicker.getInstance(input)).not.toBe(first)
    await open(input)
    expect(document.querySelectorAll('[data-vc="calendar"]')).toHaveLength(1)
  })

  test('the popup carries Tabler calendar styles on the lowest supported CSS', async () => {
    const { input } = await renderDatepicker()
    await open(input)
    const style = getComputedStyle(popup())
    expect(style.getPropertyValue('--tblr-calendar-color').trim()).not.toBe('')
    expect(style.position).toBe('absolute')
    expect(getComputedStyle(day('2026-03-14')).backgroundColor).not.toBe(
      getComputedStyle(day('2026-03-15')).backgroundColor,
    )
  })

  test('the open popup has no axe violations', async () => {
    const { input } = await renderDatepicker()
    await open(input)
    // Region is a best-practice page rule, not WCAG: the popup sits on body outside a provided layer.
    await expectNoAxeViolations(popup(), { rules: { region: { enabled: false } } }, { incomplete: true })
  })

  test('a disabled field does not open, and disabling an open field closes it', async () => {
    const { input, extra, Datepicker } = await renderDatepicker()
    const live = () =>
      Datepicker.getInstance(input) as (DatepickerInstance & { show(): Promise<void> }) | null
    await open(input)
    extra.value = { disabled: true }
    await nextTick()
    expect(input.disabled).toBe(true)
    await expectClosed()
    await live()?.show()
    await new Promise((resolve) => setTimeout(resolve, 50))
    await expectClosed()
  })

  test('inside a form field it takes the id, description, required and invalid state', async () => {
    const screen = await render({
      render: () =>
        h(
          TFormField,
          { label: 'Start', hint: 'The first day', invalid: true, feedback: 'Pick a day', required: true },
          () => h(TDatepicker, { modelValue: '2026-03-14', format: 'iso' }),
        ),
    })
    const input = field(screen.container)
    await loaded(input)
    const label = element('label', screen.container)
    expect(label.getAttribute('for')).toBe(input.id)
    expect(input.id).not.toBe('')
    expect(input.getAttribute('aria-describedby')).not.toBeNull()
    expect(input.required).toBe(true)
    expect(input.classList.contains('is-invalid')).toBe(true)
    expect(input.getAttribute('aria-invalid')).toBe('true')
    expectClassContract(screen.container)
    // Only the field: the form field's own hint and feedback are checked in its spec.
    await expectNoAxeViolations(input)
  })

  test('outside a form field its own id, required and description reach the field', async () => {
    const { input } = await renderDatepicker('2026-03-14', {
      id: 'trip-start',
      required: true,
      'aria-describedby': 'trip-hint',
    })
    expect(input.id).toBe('trip-start')
    expect(input.required).toBe(true)
    expect(input.getAttribute('aria-describedby')).toBe('trip-hint')
  })

  test('size and valid use the control classes', async () => {
    const { input } = await renderDatepicker('2026-03-14', { size: 'sm', valid: true })
    expect(input.className).toBe('form-control form-control-sm is-valid')
  })

  test('no data-bs or data-tblr attribute reaches the field or the calendar', async () => {
    const before = document.body.textContent
    const { input } = await renderDatepicker('2026-03-14', {
      'data-bs-toggle': 'datepicker',
      'data-bs-vcp-options': JSON.stringify({ layouts: { default: '<b id="injected">x</b>' } }),
      'data-bs-config': JSON.stringify({ vcpOptions: { layouts: { default: '<b id="injected">x</b>' } } }),
      'data-bs-inline': 'true',
      'data-tblr-display-element': 'body',
      'data-test-kept': 'yes',
    })
    expect(
      [...input.attributes]
        .map((attribute) => attribute.name)
        .filter((name) => /^data-(bs|tblr)-/.test(name)),
    ).toEqual([])
    expect(input.getAttribute('data-test-kept')).toBe('yes')
    input.focus()
    await open(input)
    expect(document.getElementById('injected')).toBeNull()
    expect(popup().parentElement).toBe(document.body)
    expect(document.body.textContent.startsWith(before)).toBe(true)
  })

  test('a format object made fresh on each render keeps the widget across picks', async () => {
    const model = shallowRef<Dates>(['2026-03-14'])
    const screen = await render({
      setup: () => () =>
        h(TDatepicker, {
          modelValue: model.value,
          'onUpdate:modelValue': (value: Dates) => {
            model.value = value
          },
          mode: 'multiple',
          // A new object on each render, equal in structure.
          format: { year: 'numeric', month: '2-digit', day: '2-digit' },
          'aria-label': 'Date',
        }),
    })
    const input = field(screen.container)
    const Datepicker = await loaded(input)
    const first = Datepicker.getInstance(input)
    await open(input)
    await userEvent.click(day('2026-03-16'))
    await expect.poll(() => model.value).toEqual(['2026-03-14', '2026-03-16'])
    expect(Datepicker.getInstance(input)).toBe(first)
    expect(popup().hasAttribute('data-vc-calendar-hidden')).toBe(false)
    await userEvent.click(day('2026-03-18'))
    await expect.poll(() => model.value).toEqual(['2026-03-14', '2026-03-16', '2026-03-18'])
  })

  test('unmounting with the popup open releases the widget and leaves nothing behind', async () => {
    const before = bodyChildren()
    const { screen, input, root, Datepicker } = await renderDatepicker()
    await open(input)
    await screen.unmount()
    expectWidgetReleased(Datepicker, input, before, root)
  })

  test('a widget that fails to start emits load-error', async () => {
    const Datepicker = await loadDatepicker()
    const reason = new Error('create failed')
    vi.spyOn(Datepicker, 'getOrCreateInstance').mockImplementationOnce(() => {
      throw reason
    })
    const errors: unknown[] = []
    await render({
      render: () => h(TDatepicker, { 'onLoad-error': (error: unknown) => errors.push(error) }),
    })
    await expect.poll(() => errors).toEqual([reason])
  })

  test('a global without a Calendar class is replaced', async () => {
    const previous = host.VanillaCalendarPro
    host.VanillaCalendarPro = {}
    try {
      const errors: unknown[] = []
      const { input, model } = await renderDatepicker('2026-03-14', {
        'onLoad-error': (error: unknown) => errors.push(error),
      })
      await open(input)
      await userEvent.click(day('2026-03-20'))
      await expect.poll(() => model.value).toBe('2026-03-20')
      expect(errors).toEqual([])
      expect(host.VanillaCalendarPro).toHaveProperty('Calendar')
    } finally {
      if (previous === undefined) delete host.VanillaCalendarPro
      else host.VanillaCalendarPro = previous
    }
  })

  test("page markup that Tabler's chunk arms cannot pass the calendar HTML", async () => {
    await renderDatepicker()
    const layouts = { default: '<b id="page-injected">x</b>' }
    const popups = { '2026-03-20': { html: '<b id="popup-injected">x</b>' } }
    await render({
      render: () =>
        h('input', {
          'data-bs-toggle': 'datepicker',
          'data-bs-selected-dates': '["2026-03-14"]',
          'data-bs-vcp-options': JSON.stringify({ layouts, popups }),
          'aria-label': 'Page date',
          class: 'page-date',
        }),
    })
    const page = element('input.page-date')
    await userEvent.click(page)
    await expect.poll(() => document.querySelectorAll('[data-vc="calendar"]').length).toBe(1)
    await expect.poll(() => document.querySelector('[data-vc-date="2026-03-20"]')).not.toBeNull()
    expect(document.getElementById('page-injected')).toBeNull()
    expect(document.getElementById('popup-injected')).toBeNull()
    // The page's own instance is not the component's to dispose.
    ;(await loadDatepicker()).getInstance(page)?.dispose()
  })
})

themed('datepicker in a dialog', () => {
  async function openInDialog() {
    const model = shallowRef<Dates>('2026-03-14')
    const shown = ref(true)
    const modalOpen = ref(true)
    await render({
      setup: () => () =>
        h(
          TModal,
          {
            open: modalOpen.value,
            title: 'Date settings',
            'onUpdate:open': (value: boolean) => (modalOpen.value = value),
          },
          () =>
            shown.value
              ? h(TDatepicker, {
                  modelValue: model.value,
                  'onUpdate:modelValue': (value: Dates) => {
                    model.value = value
                  },
                  format: 'iso',
                  'aria-label': 'Date',
                })
              : null,
        ),
    })
    const input = field()
    const Datepicker = await loaded(input)
    await open(input)
    return { model, shown, modalOpen, input, Datepicker }
  }

  test('the popup sits in the dialog, above it and inside its pointer layer', async () => {
    await openInDialog()
    const dialog = element('.modal [role="dialog"]')
    expect(dialog.contains(popup())).toBe(true)
    await expectClickable(day('2026-03-20'))
  })

  test('the popup is placed under the field', async () => {
    const { input } = await openInDialog()
    // The popup's own top margin is Tabler's gap between field and calendar.
    await expect
      .poll(() => {
        const anchor = input.getBoundingClientRect()
        const box = popup().getBoundingClientRect()
        const gap = Number.parseFloat(getComputedStyle(popup()).marginTop)
        return Math.abs(box.left - anchor.left) < 1 && Math.abs(box.top - anchor.bottom - gap) < 1
      })
      .toBe(true)
  })

  test('a picked day sets the model and leaves the modal open', async () => {
    const { model, modalOpen } = await openInDialog()
    await userEvent.click(day('2026-03-20'))
    await expect.poll(() => model.value).toBe('2026-03-20')
    await expectClosed()
    expect(modalOpen.value).toBe(true)
    await expect.element(element('.modal.show [role="dialog"]')).toBeVisible()
  })

  test('Escape closes the popup and not the modal', async () => {
    const { modalOpen } = await openInDialog()
    await userEvent.keyboard('{Escape}')
    await expectClosed()
    await new Promise((resolve) => setTimeout(resolve, 50))
    expect(modalOpen.value).toBe(true)
  })

  test('removing the field while the popup is open removes the popup from the dialog', async () => {
    const { shown, input, Datepicker } = await openInDialog()
    shown.value = false
    await nextTick()
    await expect.poll(() => document.querySelector('[data-vc="calendar"]')).toBeNull()
    expect(Datepicker.getInstance(input)).toBeNull()
  })
})
