import { renderToString } from '@vue/server-renderer'
import { expect, test, vi } from 'vitest'
import { createSSRApp, defineComponent, h, withDirectives, type Component } from 'vue'
import {
  TClipboard,
  TCountUp,
  TDatepicker,
  TFormField,
  TInput,
  TOtpInput,
  TPasswordStrength,
  TSortable,
  TSparkline,
  TSwitchIcon,
  TTextarea,
  useConfetti,
  vAutosize,
  vInputMask,
} from '../src/index'
import SpikeDatepicker from './fixtures/SpikeDatepicker.vue'

const loads = vi.hoisted(() => ({ otp: vi.fn(), strength: vi.fn() }))
vi.mock('../src/widgets/otp-input', async (actual) => ({
  ...(await actual<typeof import('../src/widgets/otp-input')>()),
  loadOtpInput: loads.otp,
}))
vi.mock('../src/widgets/strength', async (actual) => ({
  ...(await actual<typeof import('../src/widgets/strength')>()),
  loadStrength: loads.strength,
}))

test('renders the date label and input without loading a widget or warning', async () => {
  const load = vi.fn()
  const warn = vi.fn()
  const app = createSSRApp({ render: () => h(SpikeDatepicker, { load }) })
  app.config.warnHandler = warn
  const html = await renderToString(app)
  expect(html).toContain('class="form-label"')
  expect(html).toContain('>Date</label>')
  expect(html).toContain('type="text"')
  expect(html).toContain('class="form-control"')
  const id = /<input id="([^"]+)"/.exec(html)?.[1]
  expect(id).toBeTruthy()
  if (!id) throw new Error('Missing input id')
  expect(html).toContain(`for="${id}"`)
  expect(load).not.toHaveBeenCalled()
  expect(warn).not.toHaveBeenCalled()
})

test('imports widget modules without browser globals', async () => {
  expect(typeof window).toBe('undefined')
  await expect(import('../src/widgets/datepicker')).resolves.toHaveProperty('loadDatepicker')
  await expect(import('../src/widgets/use-tabler-widget')).resolves.toHaveProperty('useTablerWidget')
})

test('renders the switch icon with its pressed state and both icons, loading nothing', async () => {
  const warn = vi.fn()
  const app = createSSRApp({
    render: () =>
      h(
        TSwitchIcon,
        { label: 'Like', modelValue: true, variant: 'fade' },
        { off: () => h('span', 'off'), on: () => h('span', 'on') },
      ),
  })
  app.config.warnHandler = warn
  const html = await renderToString(app)
  expect(html).toContain('type="button"')
  expect(html).toContain('class="switch-icon switch-icon-fade active"')
  expect(html).toContain('aria-pressed="true"')
  expect(html).toContain('aria-label="Like"')
  expect(html).toContain('<span class="switch-icon-a"><!--[--><span>off</span><!--]--></span>')
  expect(html).toContain('<span class="switch-icon-b"><!--[--><span>on</span><!--]--></span>')
  expect(warn).not.toHaveBeenCalled()
})

test('renders the clipboard button with its label and a hidden status, loading nothing', async () => {
  const warn = vi.fn()
  const app = createSSRApp({ render: () => h(TClipboard, { text: '<b>x</b>', color: 'primary' }) })
  app.config.warnHandler = warn
  const html = await renderToString(app)
  expect(html).toContain('class="btn btn-primary"')
  expect(html).toContain('<span class="clipboard-label"><!--[-->Copy<!--]--></span>')
  expect(html).toContain(
    '<span class="clipboard-feedback" hidden role="status"><!--[-->Copied<!--]--></span>',
  )
  expect(html).not.toContain('<b>')
  expect(warn).not.toHaveBeenCalled()
})

test('imports the switch icon and clipboard loaders without browser globals', async () => {
  expect(typeof window).toBe('undefined')
  await expect(import('../src/widgets/switch-icon')).resolves.toHaveProperty('loadSwitchIcon')
  await expect(import('../src/widgets/clipboard')).resolves.toHaveProperty('loadClipboard')
})

test('renders the datepicker field with its field context, loading nothing and writing no value', async () => {
  const warn = vi.fn()
  const app = createSSRApp({
    render: () =>
      h(TFormField, { label: 'Start', required: true }, () =>
        h(TDatepicker, { modelValue: '2026-03-14', size: 'sm', invalid: true }),
      ),
  })
  app.config.warnHandler = warn
  const html = await renderToString(app)
  expect(html).toContain('type="text"')
  expect(html).toContain('class="form-control form-control-sm is-invalid"')
  expect(html).toContain('autocomplete="off"')
  expect(html).toContain('aria-invalid="true"')
  expect(html).toContain('required')
  // The widget writes the formatted date once it starts in the browser.
  expect(html).not.toContain('2026-03-14')
  expect(warn).not.toHaveBeenCalled()
})
test('renders the count up with its plain number, loading nothing', async () => {
  const warn = vi.fn()
  const app = createSSRApp({
    render: () => [
      h(TCountUp, { value: 1234.5, decimal: ',', separator: '.' }),
      h(TCountUp, { value: 208, format: 'time' }),
      h(TCountUp, { value: Number.NaN }),
    ],
  })
  app.config.warnHandler = warn
  const html = await renderToString(app)
  expect(html).toBe('<!--[--><span>1234,5</span><span>3:28</span><span></span><!--]-->')
  expect(warn).not.toHaveBeenCalled()
})

test('renders the sparkline box with its name and no chart, loading nothing', async () => {
  const warn = vi.fn()
  const app = createSSRApp({
    render: () => h(TSparkline, { label: 'Signups', values: [3, 4, 2], color: 'green', size: 'sm' }),
  })
  app.config.warnHandler = warn
  const html = await renderToString(app)
  expect(html).toBe(
    '<span class="sparkline sparkline-sm text-green" role="img" aria-label="Signups: 3, 4, 2"></span>',
  )
  expect(warn).not.toHaveBeenCalled()
})

test('imports the count up and sparkline loaders without browser globals', async () => {
  expect(typeof window).toBe('undefined')
  await expect(import('../src/widgets/count-up')).resolves.toHaveProperty('loadCountUp')
  await expect(import('../src/widgets/sparkline')).resolves.toHaveProperty('loadSparkline')
})

test('renders the code input with its field and no value, loading nothing', async () => {
  const warn = vi.fn()
  const app = createSSRApp({
    render: () =>
      h(TFormField, { label: 'Code', invalid: true }, () =>
        h(TOtpInput, { modelValue: '123456', length: 4, size: 'sm', type: 'alpha', name: 'code' }),
      ),
  })
  app.config.warnHandler = warn
  const html = await renderToString(app)
  expect(html).toContain('<div class="otp otp-sm is-invalid">')
  expect(html).toMatch(
    /<input id="[^"]+" class="otp-input" autocomplete="one-time-code" aria-invalid="true" name="code" type="text" maxlength="4" inputmode="text" pattern="\[A-Za-z\]\*">/,
  )
  expect(html).not.toContain('123456')
  expect(html).not.toContain('otp-rendered')
  expect(html).not.toContain('otp-slot')
  expect(loads.otp).not.toHaveBeenCalled()
  expect(warn).not.toHaveBeenCalled()
})

test("keeps the code input's own type, length, input mode and pattern over passed-through attributes", async () => {
  const html = await renderToString(
    createSSRApp({
      render: () => h(TOtpInput, { maxlength: '99', inputmode: 'none', pattern: '.*', 'aria-label': 'Code' }),
    }),
  )
  for (const attribute of ['type="text"', 'maxlength="6"', 'inputmode="numeric"', 'pattern="[0-9]*"']) {
    expect(html).toContain(attribute)
  }
  expect(html).not.toContain('maxlength="99"')
  expect(html).not.toContain('inputmode="none"')
})

test('caps the code input at 32 cells on the server too', async () => {
  const html = await renderToString(createSSRApp({ render: () => h(TOtpInput, { length: 40 }) }))
  expect(html).toContain('maxlength="32"')
})

test('renders the password field and an empty meter, never the password, loading nothing', async () => {
  const warn = vi.fn()
  const app = createSSRApp({
    render: () =>
      h(TFormField, { label: 'Password' }, () =>
        h(TPasswordStrength, { modelValue: 'hunter2-<b>secret</b>', size: 'lg', valid: true }),
      ),
  })
  app.config.warnHandler = warn
  const html = await renderToString(app)
  expect(html).toContain('class="form-control form-control-lg is-valid" autocomplete="new-password"')
  expect(html).toContain('type="password"')
  expect(html).toContain(
    '<div class="strength" role="progressbar" aria-label="Password strength" aria-valuemin="0" aria-valuemax="4" aria-valuenow="0">',
  )
  expect(html.match(/class="strength-segment" aria-hidden="true"/g)).toHaveLength(4)
  expect(html).toContain('<div class="strength-text" aria-live="polite"></div>')
  expect(html).not.toContain('hunter2')
  expect(html).not.toContain('value=')
  expect(loads.strength).not.toHaveBeenCalled()
  expect(warn).not.toHaveBeenCalled()
})

test('imports the code input and strength loaders without browser globals', async () => {
  expect(typeof window).toBe('undefined')
  await expect(import('../src/widgets/otp-input')).resolves.toHaveProperty('loadOtpInput')
  await expect(import('../src/widgets/strength')).resolves.toHaveProperty('loadStrength')
})

test('renders a textarea with v-autosize unchanged, loading nothing', async () => {
  const warn = vi.fn()
  const app = createSSRApp({
    render: () => [
      withDirectives(h('textarea', { rows: 2, style: 'color: red' }, 'hello'), [[vAutosize]]),
      withDirectives(h(TTextarea, { modelValue: 'there' }), [[vAutosize, true]]),
    ],
  })
  app.config.warnHandler = warn
  const html = await renderToString(app)
  expect(html).toContain('<textarea rows="2" style="color:red;">hello</textarea>')
  expect(html).toContain('class="form-control"')
  expect(html).toContain('>there</textarea>')
  expect(html).not.toContain('overflow')
  expect(html).not.toContain('resize')
  expect(warn).not.toHaveBeenCalled()
})

test('useConfetti in a server render touches no browser global and bursts nothing', async () => {
  const warn = vi.fn()
  let burst: Promise<void> | undefined
  let confetti: ReturnType<typeof useConfetti> | undefined
  const app = createSSRApp(
    defineComponent({
      setup() {
        confetti = useConfetti({ count: 3 })
        burst = confetti.burst()
        confetti.stop()
        return () => h('button', { type: 'button' }, 'Celebrate')
      },
    }),
  )
  app.config.warnHandler = warn
  const html = await renderToString(app)
  expect(html).toBe('<button type="button">Celebrate</button>')
  await expect(burst).resolves.toBeUndefined()
  // No load was tried: a load on the server would fail and leave its reason here.
  expect(confetti?.error.value).toBeUndefined()
  expect(warn).not.toHaveBeenCalled()
})

test('imports the autosize and confetti modules without browser globals', async () => {
  expect(typeof window).toBe('undefined')
  await expect(import('../src/widgets/autosize')).resolves.toHaveProperty('loadAutosize')
  await expect(import('../src/widgets/confetti')).resolves.toHaveProperty('loadConfetti')
  await expect(import('../src/widgets/widget-directive')).resolves.toHaveProperty('createWidgetDirective')
})

// A generic component's own type asks for its typed slots, which `h` cannot check against an item type it infers.
const SortableList = TSortable as unknown as Component

test('renders the sortable list in its order with an empty status, loading nothing', async () => {
  const warn = vi.fn()
  const app = createSSRApp({
    render: () =>
      h(
        SortableList,
        {
          modelValue: [
            { id: 1, name: '<b>Write</b>' },
            { id: 2, name: 'Ship' },
          ],
          label: 'Tasks',
          tag: 'ul',
          variant: 'list-group',
          'data-sortable': '{}',
        },
        { item: ({ item }: { item: { name: string } }) => item.name },
      ),
  })
  app.config.warnHandler = warn
  const html = await renderToString(app)
  expect(html).toBe(
    '<!--[--><ul class="list-group" aria-label="Tasks"><!--[-->' +
      '<li class="list-group-item" tabindex="0"><!--[-->&lt;b&gt;Write&lt;/b&gt;<!--]--></li>' +
      '<li class="list-group-item" tabindex="0"><!--[-->Ship<!--]--></li>' +
      '<!--]--></ul><span class="visually-hidden" role="status"></span><!--]-->',
  )
  expect(warn).not.toHaveBeenCalled()
})

test('imports the sortable loader without browser globals', async () => {
  expect(typeof window).toBe('undefined')
  await expect(import('../src/widgets/sortable')).resolves.toHaveProperty('loadSortable')
})

test('renders an input with v-input-mask unchanged, loading nothing', async () => {
  const warn = vi.fn()
  const app = createSSRApp({
    render: () => [
      withDirectives(h('input', { value: '5551234567', 'aria-label': 'Phone' }), [
        [vInputMask, '(000) 000-0000'],
      ]),
      withDirectives(h(TInput, { modelValue: '12' }), [[vInputMask, { mask: '00-00', lazy: false }]]),
    ],
  })
  app.config.warnHandler = warn
  const html = await renderToString(app)
  expect(html).toContain('<input value="5551234567" aria-label="Phone">')
  expect(html).toContain('value="12"')
  expect(html).not.toContain('_')
  expect(warn).not.toHaveBeenCalled()
})

test('imports the input mask modules without browser globals', async () => {
  expect(typeof window).toBe('undefined')
  await expect(import('../src/widgets/input-mask')).resolves.toHaveProperty('loadInputMask')
  await expect(import('../src/widgets/v-input-mask')).resolves.toHaveProperty('vInputMask')
})
