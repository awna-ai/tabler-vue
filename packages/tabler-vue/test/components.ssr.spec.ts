import { renderToString, type SSRContext } from '@vue/server-renderer'
import { expect, test, vi } from 'vitest'
import { createSSRApp, defineComponent, h, type App } from 'vue'
import * as library from '../src/index'
import {
  TPagination,
  TFilterChips,
  TDropdown,
  TDropdownItem,
  TDropdownHeader,
  TDropdownDivider,
  TRowActions,
  TDropdownPanel,
  TBadge,
  TButton,
  TConfigProvider,
  TConfirm,
  TConfirmHost,
  TModal,
  TModalHost,
  TOffcanvas,
  useConfirm,
  useModal,
  useTablerVue,
} from '../src/index'

test('renders configured strings without warnings or browser globals', async () => {
  expect(TConfigProvider).toBeDefined()
  const warn = vi.fn()
  const Child = defineComponent({
    setup() {
      const config = useTablerVue()
      return () => h('span', `${config.locale.value.close}|${config.locale.value.cancel}|${config.dir.value}`)
    },
  })
  const app = createSSRApp({
    render: () => h(TConfigProvider, { locale: { close: 'Fermer' }, dir: 'rtl' }, () => h(Child)),
  })
  app.config.warnHandler = warn
  const html = await renderToString(app)
  expect(html).toContain('<span>Fermer|Cancel|rtl</span>')
  expect(html).not.toContain('dir=')
  expect(warn).not.toHaveBeenCalled()
})

test('renders a button with props and slot without warnings or browser globals', async () => {
  const warn = vi.fn()
  const app = createSSRApp({
    render: () =>
      h(TButton, { color: 'primary', variant: 'outline', size: 'sm', loading: true }, () => 'Save'),
  })
  app.config.warnHandler = warn
  const html = await renderToString(app)
  expect(html).toContain('btn btn-outline-primary btn-sm btn-loading')
  expect(html).toContain('type="button"')
  expect(html).toContain('disabled')
  expect(html).toContain('aria-busy="true"')
  expect(html).toContain('Save')
  expect(warn).not.toHaveBeenCalled()
})

test('renders a disabled link without a button type', async () => {
  const warn = vi.fn()
  const app = createSSRApp({
    render: () =>
      h(TButton, { as: 'a', href: '/target', disabled: true, 'aria-busy': 'false' }, () => 'Open'),
  })
  app.config.warnHandler = warn
  const html = await renderToString(app)
  expect(html).toContain('<a')
  expect(html).toContain('btn disabled')
  expect(html).toContain('href="/target"')
  expect(html).toContain('aria-busy="false"')
  expect(html).toContain('aria-disabled="true"')
  expect(html).toContain('tabindex="-1"')
  expect(html).not.toContain('type=')
  expect(warn).not.toHaveBeenCalled()
})

test('renders a badge with props and slot without warnings or browser globals', async () => {
  const warn = vi.fn()
  const app = createSSRApp({
    render: () => h(TBadge, { color: 'azure', size: 'lg', shape: 'pill' }, () => 'Ready'),
  })
  app.config.warnHandler = warn
  const html = await renderToString(app)
  expect(html).toContain('badge bg-azure text-azure-fg badge-lg badge-pill')
  expect(html).toContain('Ready')
  expect(warn).not.toHaveBeenCalled()
})

for (const [name, component, variant, base, shapeClass] of [
  ['button', TButton, 'link', 'btn', 'btn-pill'],
  ['badge', TBadge, 'ghost', 'badge', 'badge-pill'],
] as const) {
  test.each([
    { color: 'primary', variant },
    ...['constructor', '__proto__', 'toString', 'unknown'].flatMap((key) => [
      { color: key, variant: 'solid' },
      { color: 'primary', variant: key },
    ]),
  ])(`renders ${name} safely with unsupported color or variant: %j`, async (props) => {
    const app = createSSRApp({
      render: () => h(component, { ...props, size: 'sm', shape: 'pill' } as never),
    })
    const html = await renderToString(app)
    expect(html.match(/class="([^"]*)"/)?.[1]).toBe(`${base} ${base}-sm ${shapeClass}`)
  })
}

test.each([false, true])('renders modal open=%s without markup or warnings', async (open) => {
  const warn = vi.fn()
  const app = createSSRApp({ render: () => h(TModal, { title: 'Settings', open }) })
  app.config.warnHandler = warn
  const html = await renderToString(app)
  expect(html).not.toMatch(/class=["'][^"']*\bmodal\b/)
  expect(html).not.toContain('role="dialog"')
  expect(warn).not.toHaveBeenCalled()
})

test.each([false, true])('renders confirm open=%s without modal markup or warnings', async (open) => {
  const warn = vi.fn()
  const app = createSSRApp({
    render: () => h(TConfirm, { open, title: 'Delete 3 drafts?', confirmLabel: 'Delete drafts' }),
  })
  app.config.warnHandler = warn
  const html = await renderToString(app)
  expect(html).not.toContain('role="dialog"')
  expect(html).not.toMatch(/class=["'][^"']*\bmodal\b/)
  expect(warn).not.toHaveBeenCalled()
})

test('confirm host renders its slot and resolves server requests false without warnings', async () => {
  const warn = vi.fn()
  let answer: Promise<boolean> | undefined
  const Child = defineComponent({
    setup() {
      answer = useConfirm().confirm({ title: 'Delete 3 drafts?', confirmLabel: 'Delete drafts' })
      return () => h('p', 'Draft list')
    },
  })
  const app = createSSRApp({ render: () => h(TConfirmHost, null, () => h(Child)) })
  app.config.warnHandler = warn
  const html = await renderToString(app)
  expect(html).toContain('<p>Draft list</p>')
  expect(html).not.toContain('role="dialog"')
  expect(html).not.toMatch(/class=["'][^"']*\bmodal\b/)
  await expect(answer).resolves.toBe(false)
  expect(warn).not.toHaveBeenCalled()
})

test('modal host renders its slot and resolves server opens undefined without warnings', async () => {
  const warn = vi.fn()
  let result: Promise<unknown> | undefined
  const Body = defineComponent({ render: () => h('p', 'Rename form') })
  const Child = defineComponent({
    setup() {
      result = useModal().open(Body, { title: 'Rename draft' }).result
      return () => h('p', 'Draft list')
    },
  })
  const app = createSSRApp({ render: () => h(TModalHost, null, () => h(Child)) })
  app.config.warnHandler = warn
  const ctx: SSRContext = {}
  const html = await renderToString(app, ctx)
  expect(html).toContain('<p>Draft list</p>')
  expect(html).not.toContain('Rename form')
  expect(html).not.toContain('role="dialog"')
  expect(html).not.toMatch(/class=["'][^"']*\bmodal\b/)
  expect(ctx.teleports?.body).toBeUndefined()
  await expect(result).resolves.toBeUndefined()
  expect(warn).not.toHaveBeenCalled()
})

for (const modal of [true, false]) {
  test.each([false, true])(
    `renders offcanvas modal=${String(modal)} open=%s without panel markup or warnings`,
    async (open) => {
      const warn = vi.fn()
      const app = createSSRApp({ render: () => h(TOffcanvas, { title: 'Settings', open, modal }) })
      app.config.warnHandler = warn
      const ctx: SSRContext = {}
      const html = await renderToString(app, ctx)
      expect(ctx.teleports?.body).toBeUndefined()
      expect(html).not.toContain('role="dialog"')
      expect(html).not.toMatch(/class=["'][^"']*\boffcanvas\b/)
      expect(warn).not.toHaveBeenCalled()
    },
  )
}

for (const [name, component] of Object.entries({ TDropdown, TRowActions, TDropdownPanel })) {
  test.each([false, true])(`renders ${name} open=%s with only its trigger`, async (open) => {
    const warn = vi.fn()
    const app = createSSRApp({
      render: () => h(component, { open, label: 'Actions', items: [] }, () => 'Hidden content'),
    })
    app.config.warnHandler = warn
    const ctx: SSRContext = {}
    const html = await renderToString(app, ctx)
    expect(html).toContain('Actions')
    expect(html).toContain('<button')
    expect(html).not.toMatch(/class=["'][^"']*\bdropdown-menu\b/)
    expect(html).not.toContain('Hidden content')
    expect(ctx.teleports?.body).toBeUndefined()
    expect(warn).not.toHaveBeenCalled()
  })
}
// reka-ui 2.12's menu content reads document.activeElement in an immediate watcher, which runs during server
// setup when the content is open or force-mounted, and once document exists its dismissable layer reads
// document.defaultView for its Escape listener. Answer those two reads as a server would (no element, no window)
// and record every other read, so these cases still prove the items themselves touch no browser global.
const rekaServerReads: Record<PropertyKey, null | undefined> = { activeElement: null, defaultView: undefined }

async function renderInMenuContent(app: App): Promise<string> {
  const reads: PropertyKey[] = []
  const serverDocument = new Proxy(
    {},
    {
      get(_target, key) {
        if (Object.hasOwn(rekaServerReads, key)) return rekaServerReads[key]
        reads.push(key)
        return undefined
      },
    },
  )
  vi.stubGlobal('document', serverDocument)
  try {
    return await renderToString(app)
  } finally {
    vi.unstubAllGlobals()
    expect(reads).toEqual([])
  }
}

for (const [name, component] of Object.entries({ TDropdownItem, TDropdownHeader, TDropdownDivider })) {
  test.each([false, true])(`renders ${name} in open=%s dropdown without warnings`, async (open) => {
    const warn = vi.fn()
    const { DropdownMenuRoot, DropdownMenuContent } = await import('reka-ui')
    const app = createSSRApp({
      render: () =>
        h(DropdownMenuRoot, { open, modal: false }, () =>
          h(DropdownMenuContent, { forceMount: true }, () => h(component)),
        ),
    })
    app.config.warnHandler = warn
    await renderInMenuContent(app)
    expect(warn).not.toHaveBeenCalled()
  })
}
test.each(['constructor', '__proto__', 'toString', 'unknown'])(
  'dropdown item ignores unsupported tone %s',
  async (tone) => {
    // Render the item under Reka's providers without a portal so SSR exercises its guard.
    const { DropdownMenuRoot, DropdownMenuContent } = await import('reka-ui')
    const warn = vi.fn()
    const app = createSSRApp({
      render: () =>
        h(DropdownMenuRoot, { open: true, modal: false }, () =>
          h(DropdownMenuContent, { forceMount: true }, () =>
            h(TDropdownItem, { tone } as never, () => 'Archive'),
          ),
        ),
    })
    app.config.warnHandler = warn
    const html = await renderInMenuContent(app)
    expect(html).toContain('class="dropdown-item"')
    expect(html).not.toContain('function ')
    expect(warn).not.toHaveBeenCalled()
  },
)

test('pagination renders a live summary and page list without warnings', async () => {
  const warn = vi.fn()
  const app = createSSRApp({ render: () => h(TPagination, { total: 95, pageSize: 10, page: 5 }) })
  app.config.warnHandler = warn
  const html = await renderToString(app)
  expect(html).toContain('aria-live="polite"')
  expect(html).toContain('Showing 41 to 50 of 95')
  expect(html).toContain('aria-label="Page 7"')
  expect(html).toContain('aria-label="Page 10"')
  expect(html).toContain('…')
  expect(warn).not.toHaveBeenCalled()
})
test('filter chips render chips and add trigger but no editor without warnings', async () => {
  const warn = vi.fn()
  const app = createSSRApp({
    render: () =>
      h(TFilterChips, {
        fields: [{ key: 'name', label: 'Name', type: 'text' }],
        modelValue: [{ field: 'name', op: 'contains', value: 'draft' }],
      }),
  })
  app.config.warnHandler = warn
  const html = await renderToString(app)
  expect(html).toContain('class="tag"')
  expect(html).toContain('Name contains draft')
  expect(html).toContain('Add filter')
  expect(html).not.toContain('<form')
  expect(html).not.toContain('role="dialog"')
  expect(warn).not.toHaveBeenCalled()
})

test('pagination selects only the current page size on the server', async () => {
  const app = createSSRApp({ render: () => h(TPagination, { total: 95, pageSize: 50 }) })
  const html = await renderToString(app)
  const options = html.match(/<option\b[^>]*>[^<]*<\/option>/g) ?? []
  expect(options.filter((option) => /\bselected(?:[\s=>])/.test(option))).toEqual([
    '<option value="50" selected>50</option>',
  ])
})

for (const state of ['loading', 'empty', 'error', 'ready'] as const) {
  test.each([false, true])(
    `async state ${state} renders with slots=%s without warnings`,
    async (withSlots) => {
      expect(library).toHaveProperty('TAsyncState')
      const warn = vi.fn()
      const slots = withSlots
        ? {
            default: () => h('p', 'Existing content'),
            loading: () => h('p', 'Custom loading'),
            empty: () => h('p', 'Custom empty'),
            error: () => h('p', 'Custom error'),
          }
        : undefined
      const app = createSSRApp({ render: () => h(library.TAsyncState, { state }, slots) })
      app.config.warnHandler = warn
      const html = await renderToString(app)
      expect(html.startsWith('<div')).toBe(true)
      expect(html.includes('aria-busy="true"')).toBe(state === 'loading')
      if (state !== 'loading') expect(html).not.toContain('aria-busy')
      if (withSlots) {
        expect(html).toContain(state === 'ready' ? 'Existing content' : `Custom ${state}`)
        expect(html.includes('Existing content')).toBe(state === 'ready')
        expect(html).not.toContain('placeholder-glow')
        expect(html).not.toContain('role="alert"')
      } else if (state === 'loading') {
        expect(html).toContain('class="placeholder-glow" aria-hidden="true"')
        expect(html).toContain('role="status">Loading</span>')
        for (const width of [12, 9, 6]) expect(html).toContain(`class="placeholder col-${String(width)}"`)
      } else if (state === 'empty') {
        expect(html).toContain('No results')
        expect(html).not.toContain('empty-img')
        expect(html).not.toContain('empty-subtitle')
        expect(html).not.toContain('empty-action')
      } else if (state === 'error') {
        expect(html).toContain('role="alert"')
        expect(html).toContain('Something went wrong.')
        expect(html).toContain('Retry')
        expect(html).toContain('type="button"')
      }
      expect(warn).not.toHaveBeenCalled()
    },
  )
}

test('async error escapes text and keeps content after the alert only when requested', async () => {
  expect(library).toHaveProperty('TAsyncState')
  for (const keepContent of [false, true]) {
    const app = createSSRApp({
      render: () =>
        h(library.TAsyncState, { state: 'error', error: '<b>bold</b>', keepContent, retrying: true }, () =>
          h('p', 'Existing content'),
        ),
    })
    const html = await renderToString(app)
    expect(html).toContain('&lt;b&gt;bold&lt;/b&gt;')
    expect(html).not.toContain('<b>')
    expect(html).toContain('aria-disabled="true"')
    expect(html).not.toMatch(/\sdisabled(?:[\s=>])/)
    expect(html).toContain('class="spinner-border spinner-border-sm" aria-hidden="true"')
    expect(html.includes('Existing content')).toBe(keepContent)
    if (keepContent) expect(html.indexOf('role="alert"')).toBeLessThan(html.indexOf('Existing content'))
  }
})

for (const state of ['ready', 'loading', 'empty', 'error'] as const) {
  test(`table ${state} renders sorted headers and safe cells without warnings`, async () => {
    expect(library).toHaveProperty('TTable')
    const warn = vi.fn()
    const app = createSSRApp({
      render: () =>
        h(library.TTable, {
          columns: [
            { key: 'name', label: 'Fruit', sortable: true },
            { key: 'toString', label: 'Other' },
          ],
          rows: [{ id: 1, name: '<b>bold</b>' }],
          state,
          keepContent: true,
          sort: { key: 'name', dir: 'asc' },
        }),
    })
    app.config.warnHandler = warn
    const html = await renderToString(app)
    expect(html).toContain('aria-sort="ascending"')
    expect(html).toContain('table-sort asc')
    expect(html.includes('&lt;b&gt;bold&lt;/b&gt;')).toBe(state === 'ready' || state === 'error')
    expect(html).not.toContain('<b>')
    expect(html).not.toContain('function toString')
    expect(html.includes('role="alert"')).toBe(state === 'error')
    expect(html.includes('placeholder-glow')).toBe(state === 'loading')
    expect(html.includes('No results')).toBe(state === 'empty')
    expect(html.includes('aria-busy="true"')).toBe(state === 'loading')
    if (state === 'error') expect(html.indexOf('role="alert"')).toBeLessThan(html.indexOf('&lt;b&gt;'))
    expect(warn).not.toHaveBeenCalled()
  })
}

test('table renders card, toolbar, footer and typed dynamic cell slots without warnings', async () => {
  expect(library).toHaveProperty('TTable')
  const warn = vi.fn()
  const app = createSSRApp({
    render: () =>
      h(
        library.TTable,
        {
          columns: [{ key: 'name', label: 'Fruit' }],
          rows: [{ id: 'apple', name: 'Apple' }],
          card: true,
        },
        {
          toolbar: () => h('p', 'Fruit list'),
          footer: () => h('p', 'One fruit'),
          'cell-name': ({
            row,
            value,
            index,
          }: {
            row: Readonly<Record<string, unknown>>
            value: unknown
            index: number
          }) => h('span', `${String(row.id)}:${String(value)}:${String(index)}`),
        },
      ),
  })
  app.config.warnHandler = warn
  const html = await renderToString(app)
  expect(html).toContain('class="card"')
  expect(html).toContain('class="card-header"')
  expect(html).toContain('card-table')
  expect(html).toContain('class="card-footer"')
  expect(html).toContain('apple:Apple:0')
  expect(warn).not.toHaveBeenCalled()
})

for (const state of ['loading', 'error'] as const) {
  test(`table ${state} with no rows keeps its explicit state without warnings`, async () => {
    const warn = vi.fn()
    const app = createSSRApp({
      render: () =>
        h(library.TTable, {
          columns: [{ key: 'name', label: 'Fruit' }],
          rows: [],
          state,
          error: 'Could not load fruit.',
        }),
    })
    app.config.warnHandler = warn
    const html = await renderToString(app)
    expect(html).not.toContain('No results')
    expect(html.includes('placeholder-glow')).toBe(state === 'loading')
    expect(html.includes('role="alert"')).toBe(state === 'error')
    if (state === 'error') expect(html).toContain('Could not load fruit.')
    expect(warn).not.toHaveBeenCalled()
  })
}

test('table accepts interface rows and explicit undefined optional props with defaults', async () => {
  interface Fruit {
    id: number
    name: string
  }
  const rows: readonly Fruit[] = [{ id: 1, name: 'Pear' }]
  const warn = vi.fn()
  const app = createSSRApp({
    render: () =>
      h(library.TTable, {
        columns: [{ key: 'name', label: 'Fruit' }],
        rows,
        rowKey: undefined,
        state: undefined,
        error: undefined,
        retrying: undefined,
        keepContent: undefined,
        emptyTitle: undefined,
        emptyText: undefined,
        responsive: undefined,
        stickyHeader: undefined,
        card: undefined,
        clickableRows: undefined,
      }),
  })
  app.config.warnHandler = warn
  const html = await renderToString(app)
  expect(html).toContain('<td class=""><!--[-->Pear<!--]--></td>')
  expect(html).not.toContain('No results')
  expect(warn).not.toHaveBeenCalled()
  const empty = await renderToString(
    createSSRApp({
      render: () =>
        h(library.TTable, {
          columns: [],
          rows: [],
          state: undefined,
          emptyTitle: undefined,
          emptyText: undefined,
        }),
    }),
  )
  expect(empty).toContain('No results')
})

test('page header renders every slot without warnings', async () => {
  expect(library).toHaveProperty('TPageHeader')
  const warn = vi.fn()
  const app = createSSRApp({
    render: () =>
      h(
        library.TPageHeader,
        { title: 'Invoices' },
        {
          pretitle: () => 'Overview',
          'title-end': () => h(TBadge, null, () => 'Ready'),
          subtitle: () => 'Open invoices',
          actions: () => h(TButton, null, () => 'Create'),
          breadcrumb: () =>
            h('ol', { class: 'breadcrumb' }, [
              h('li', { class: 'breadcrumb-item', 'aria-current': 'page' }, 'Invoices'),
            ]),
        },
      ),
  })
  app.config.warnHandler = warn
  const html = await renderToString(app)
  for (const text of [
    'page-header',
    'container-xl',
    'Overview',
    'Ready',
    'Open invoices',
    'Create',
    'aria-label="Breadcrumb"',
    'Invoices',
  ])
    expect(html).toContain(text)
  expect(html).toContain('<h2 class="page-title')
  expect(html.indexOf('<nav')).toBeLessThan(html.indexOf('<h2 class="page-title'))
  expect(html.indexOf('<h2 class="page-title')).toBeLessThan(html.lastIndexOf('Invoices'))
  expect(warn).not.toHaveBeenCalled()
})

test.each([false, true])('stat tile loading=%s renders without warnings', async (loading) => {
  expect(library).toHaveProperty('TStatTile')
  const warn = vi.fn()
  const app = createSSRApp({
    render: () =>
      h(
        library.TStatTile,
        {
          label: 'Revenue',
          value: 1234.5,
          sub: 'This month',
          tone: 'red',
          change: { text: '+8%', tone: 'green' },
          loading,
        },
        {
          icon: () => h('svg', { 'aria-hidden': 'true' }),
          breakdown: () => h('p', 'Paid orders'),
          sparkline: () => h('div', { 'data-test': 'spark' }, 'Trend'),
        },
      ),
  })
  app.config.warnHandler = warn
  const html = await renderToString(app)
  expect(html).toContain('Revenue')
  expect(html).toMatch(/class="(?:avatar bg-red-lt|bg-red-lt avatar)"/)
  expect(html).not.toContain('<div class="card" aria-busy')
  expect(html.includes('<div class="card-body" aria-busy="true">')).toBe(loading)
  if (!loading) expect(html).not.toContain('aria-busy')
  expect(html).toContain(`role="status">${loading ? 'Loading' : ''}</span><div class="card-body"`)
  for (const text of ['1234.5', '+8%', 'This month', 'Paid orders', 'Trend'])
    expect(html.includes(text)).toBe(!loading)
  expect(/font-variant-numeric:\s*tabular-nums/.test(html)).toBe(!loading)
  expect(warn).not.toHaveBeenCalled()
})

test('page header with container false leaves a bare inner div', async () => {
  const warn = vi.fn()
  const app = createSSRApp({ render: () => h(library.TPageHeader, { title: 'Invoices', container: false }) })
  app.config.warnHandler = warn
  const html = await renderToString(app)
  expect(html).toContain('<div class="page-header"><div><div class="row g-2 align-items-center">')
  expect(warn).not.toHaveBeenCalled()
})

test.each([{}, { expand: 'always' as const, dark: true, container: false as const }, { stacked: true }])(
  'navbar %o renders its toggler, items, a dropdown parent and both slots without warnings',
  async (props) => {
    expect(library).toHaveProperty('TNavbar')
    const warn = vi.fn()
    const app = createSSRApp({
      render: () =>
        h(
          library.TNavbar,
          {
            ...props,
            items: [
              { key: 'home', label: 'Home', href: '/', active: true },
              {
                key: 'more',
                label: 'More',
                children: [{ key: 'a', label: 'A', href: '/a', badge: { label: 'New', color: 'green' } }],
              },
              { key: 'raw', label: '<b>x</b>', badge: { label: 'New', color: 'primary' } },
            ],
          },
          { brand: () => 'Acme', end: () => 'Profile' },
        ),
    })
    app.config.warnHandler = warn
    const html = await renderToString(app)
    const id = /class="navbar-collapse[^"]*" id="([^"]+)"|id="([^"]+)" class="navbar-collapse/.exec(html)
    const collapseId = id?.[1] ?? id?.[2] ?? ''
    expect(collapseId).not.toBe('')
    expect(html.includes(`aria-controls="${collapseId}"`)).toBe(props.expand !== 'always')
    for (const text of [
      'Acme',
      'Profile',
      'aria-current="page"',
      'nav-link dropdown-toggle',
      '&lt;b&gt;x&lt;/b&gt;',
    ])
      expect(html).toContain(text)
    expect(html).not.toContain('<b>x</b>')
    expect(html.includes('data-bs-theme="dark"')).toBe(props.dark === true)
    expect(html.includes('container-xl')).toBe(props.container === undefined)
    if (props.stacked) {
      expect(html).toContain('navbar-brand navbar-brand-autodark pe-0 pe-md-3')
      expect(html).toContain('row flex-column flex-md-row flex-fill align-items-center')
    }
    expect(warn).not.toHaveBeenCalled()
  },
)

test.each([{}, { expand: 'always' as const, dark: true, end: true }])(
  'sidebar %o renders its toggler, items, an open current group and the brand without warnings',
  async (props) => {
    expect(library).toHaveProperty('TSidebar')
    const warn = vi.fn()
    const app = createSSRApp({
      render: () =>
        h(
          library.TSidebar,
          {
            ...props,
            items: [
              { key: 'overview', heading: 'Overview' },
              { key: 'home', label: 'Home', href: '/' },
              { key: 'more', label: 'More', children: [{ key: 'a', label: 'A', href: '/a', active: true }] },
              { key: 'raw', label: '<b>x</b>', badge: { label: 'New', color: 'primary' } },
            ],
          },
          { brand: () => 'Acme', footer: () => h('button', { type: 'button', class: 'nav-link' }, 'User') },
        ),
    })
    app.config.warnHandler = warn
    const html = await renderToString(app)
    const id = /class="navbar-collapse[^"]*" id="([^"]+)"|id="([^"]+)" class="navbar-collapse/.exec(html)
    const collapseId = id?.[1] ?? id?.[2] ?? ''
    expect(collapseId).not.toBe('')
    expect(html.includes(`aria-controls="${collapseId}"`)).toBe(props.expand !== 'always')
    expect(html).toMatch(/^<aside class="navbar navbar-vertical /)
    for (const text of [
      'Acme',
      '<li class="nav-section-title">Overview</li>',
      'navbar-footer',
      'nav-item dropup',
      'User',
      'aria-current="page"',
      'nav-link dropdown-toggle show',
      'aria-expanded="true"',
      'dropdown-menu show',
      '&lt;b&gt;x&lt;/b&gt;',
    ])
      expect(html).toContain(text)
    expect(html).not.toContain('<b>x</b>')
    expect(html.includes('data-bs-theme="dark"')).toBe(props.dark === true)
    expect(html.includes('navbar-right')).toBe(props.end === true)
    expect(warn).not.toHaveBeenCalled()
  },
)

test.each([{}, { centered: true }, { layout: 'boxed' as const }])(
  'page shell %o renders its skip link, landmark and slots without warnings',
  async (props) => {
    expect(library).toHaveProperty('TPage')
    const warn = vi.fn()
    const app = createSSRApp({
      render: () =>
        h(library.TPage, props, {
          navbar: () => h('header', { class: 'navbar' }, 'Navbar'),
          header: () => h(library.TPageHeader, { title: 'Invoices' }),
          default: () => 'Content',
          footer: () => 'Footer',
        }),
    })
    app.config.warnHandler = warn
    const html = await renderToString(app)
    const id = /<main id="([^"]+)"/.exec(html)?.[1] ?? ''
    expect(id).not.toBe('')
    expect(html).toContain(
      `<a class="visually-hidden-focusable skip-link" href="#${id}">Skip to main content</a>`,
    )
    for (const text of ['Invoices', 'Content', 'Footer', 'tabindex="-1"']) expect(html).toContain(text)
    expect(html.includes('Navbar')).toBe(props.centered !== true)
    expect(html.startsWith('<div class="layout-boxed d-flex flex-column min-vh-100">')).toBe(
      props.layout === 'boxed',
    )
    expect(html).toContain(props.centered ? 'class="page page-center"' : 'class="page-wrapper"')
    expect(warn).not.toHaveBeenCalled()
  },
)

test.each(['TTracking', 'TSignal', 'TLegendList', 'TStarRating'] as const)(
  '%s indicator renders without warnings',
  async (name) => {
    expect(library).toHaveProperty(name)
    const warn = vi.fn()
    const app = createSSRApp({
      render: () => {
        switch (name) {
          case 'TTracking':
            return h(library.TTracking, {
              blocks: [
                { title: 'Up', color: 'success' },
                { title: 'Down', color: 'danger' },
                { title: 'No data' },
              ],
              label: 'Uptime',
              squares: true,
            })
          case 'TSignal':
            return h(library.TSignal, { level: 2, bars: 4, color: 'green' })
          case 'TLegendList':
            return h(library.TLegendList, { divided: true }, () => [
              h(library.TLegend, { label: 'Storage', value: 1234, unit: 'GB' }),
              h(
                library.TLegend,
                { label: 'Unused', value: 0 },
                { default: () => 'Reviews', value: () => '42' },
              ),
            ])
          case 'TStarRating':
            return h(library.TStarRating, { value: 3.5 })
        }
      },
    })
    app.config.warnHandler = warn
    const html = await renderToString(app)
    if (name === 'TTracking') {
      expect(html).toContain('tracking-squares')
      expect(html).toContain('aria-label="Uptime"')
    }
    if (name === 'TSignal') expect(html).toContain('aria-label="Signal 2 of 4"')
    if (name === 'TLegendList') {
      expect(html).toContain('Storage')
      expect(html.replace(/<!--[\s\S]*?-->/g, '')).toContain('1234 <span class="legend-unit">GB</span>')
      expect(html).toContain('Reviews')
      expect(html.replace(/<!--[\s\S]*?-->/g, '')).toContain('<span class="legend-value">42</span>')
      expect(html).not.toContain('Unused')
    }
    if (name === 'TStarRating') expect(html).toContain('aria-label="3.5 out of 5"')
    expect(warn).not.toHaveBeenCalled()
  },
)

test('a datagrid renders its label and value pairs as text without warnings', async () => {
  const warn = vi.fn()
  const title = '<img src=x onerror=alert(1)>'
  const app = createSSRApp({
    render: () =>
      h(library.TDatagrid, null, () => [
        h(library.TDatagridItem, { title }, () => 'Third party'),
        h(library.TDatagridItem, null, { title: () => 'Port number', default: () => '3306' }),
      ]),
  })
  app.config.warnHandler = warn
  const html = (await renderToString(app)).replace(/<!--[\s\S]*?-->/g, '')
  expect(html).toBe(
    '<dl class="datagrid mb-0">' +
      '<div><dt class="datagrid-title">&lt;img src=x onerror=alert(1)&gt;</dt><dd class="mb-0">Third party</dd></div>' +
      '<div><dt class="datagrid-title">Port number</dt><dd class="mb-0">3306</dd></div>' +
      '</dl>',
  )
  expect(warn).not.toHaveBeenCalled()
})

test('sequence and list exports render without warnings', async () => {
  const warn = vi.fn()
  const items = [{ label: 'Library', href: '/library' }, { label: 'Data' }]
  for (const nav of [true, false]) {
    const breadcrumb = createSSRApp({ render: () => h(library.TBreadcrumb, { items, nav }) })
    breadcrumb.config.warnHandler = warn
    const html = await renderToString(breadcrumb)
    expect(html).toContain('href="/library"')
    if (!nav) expect(html.startsWith('<ol')).toBe(true)
  }
  const app = createSSRApp({
    render: () =>
      h('main', [
        h(
          library.TBreadcrumb,
          {
            items: [
              { label: 'Home', href: '/' },
              { label: 'Library', href: '/library' },
              { label: 'Data', href: '/data' },
            ],
          },
          {
            item: ({ item }: { item: library.BreadcrumbItem }) => h('span', item.label),
          },
        ),
        h(library.TSteps, null, () => [
          h(library.TStep, null, () => 'Account'),
          h(library.TStep, { active: true }, () => 'Payment'),
        ]),
        h(library.TProgressSteps, { total: 4, value: 2 }),
        h(library.TTimeline, null, () => [
          h(
            library.TTimelineItem,
            { title: 'Deploy started', time: 'Now', datetime: '2026-01-01', description: 'Preparing files.' },
            { icon: () => '+' },
          ),
          h(library.TTimelineItem, { title: 'Deploy finished' }),
        ]),
        h(library.TListGroup, null, () => [
          h(library.TListGroupItem, { as: 'a', href: '/library', disabled: true }, () => 'Library'),
          h(library.TListGroupItem, { as: 'button' }, () => 'Data'),
        ]),
        h(library.TDivider),
        h(library.TDivider, { label: 'Or' }),
      ]),
  })
  app.config.warnHandler = warn
  const html = await renderToString(app)
  for (const text of [
    'aria-current="page"',
    'aria-current="step"',
    'aria-label="2 of 4 steps"',
    'timeline-event-icon',
    'Deploy started',
    'Deploy finished',
    'list-group-item-action',
    '<hr',
    'hr-text',
  ])
    expect(html).toContain(text)
  expect(warn).not.toHaveBeenCalled()
})

test('card family and ribbon exports compose without warnings', async () => {
  for (const name of [
    'TCard',
    'TCardHeader',
    'TCardBody',
    'TCardFooter',
    'TCardTitle',
    'TCardActions',
    'TRibbon',
  ])
    expect(library).toHaveProperty(name)
  const warn = vi.fn()
  const app = createSSRApp({
    render: () =>
      h(
        library.TCard,
        { status: 'danger', stampColor: 'yellow', stampSize: 'lg' },
        {
          stamp: () => h('svg', { class: 'icon', viewBox: '0 0 24 24' }),
          default: () => [
            h(library.TRibbon, null, () => 'New'),
            h(library.TCardHeader, null, () => [
              h(library.TCardTitle, { subtitle: 'Last 30 days' }, () => 'Storage'),
              h(library.TCardActions, null, () => h('a', { href: '/reports' }, 'Monthly report')),
            ]),
            h(library.TCardBody, null, () => 'Used storage'),
            h(library.TCardFooter, null, () => 'Updated today'),
          ],
        },
      ),
  })
  app.config.warnHandler = warn
  const html = await renderToString(app)
  for (const text of [
    'class="card-title"',
    'class="card-status-top bg-danger"',
    'class="card-stamp card-stamp-lg"',
    'class="card-stamp-icon bg-yellow"',
    'class="ribbon"',
    'class="card-header"',
    'class="card-body"',
    'class="card-footer"',
    'class="card-subtitle"',
    'class="card-actions"',
    'Storage',
    'Last 30 days',
    'Monthly report',
  ])
    expect(html).toContain(text)
  expect(html.match(/aria-hidden="true"/g)).toHaveLength(2)
  expect(warn).not.toHaveBeenCalled()
})

test('link card renders without warnings', async () => {
  expect(library).toHaveProperty('TCard')
  const warn = vi.fn()
  const app = createSSRApp({
    render: () => h(library.TCard, { as: 'a', href: '/reports', linkEffect: 'pop' }, () => 'Monthly report'),
  })
  app.config.warnHandler = warn
  const html = await renderToString(app)
  expect(html).toContain('class="card card-link card-link-pop"')
  expect(html).toContain('href="/reports"')
  expect(warn).not.toHaveBeenCalled()
})

test('identity and label exports render without warnings', async () => {
  for (const name of ['TButtonList', 'TAvatar', 'TAvatarList', 'TTag', 'TTagList', 'TStatus', 'TStatusDot'])
    expect(library).toHaveProperty(name)
  const warn = vi.fn()
  const app = createSSRApp({
    render: () =>
      h('main', [
        h(library.TButtonList, null, () => h(library.TButton, null, () => 'Save')),
        h(library.TAvatar, {
          src: 'data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg"/%3E',
          label: 'Ana Lopez, online',
          status: 'success',
        }),
        h(library.TAvatar, { as: 'a', href: '/people/1', initials: 'AL', label: 'Ana Lopez' }),
        h(library.TAvatarList, { overflow: 8 }, () => h(library.TAvatar, { initials: 'AL' })),
        h(library.TTagList, null, () => h(library.TTag, { label: 'Design', removable: true })),
        h(library.TStatus, { dot: true }, () => 'Online'),
        h(library.TStatusDot, { color: 'red', label: 'Offline' }),
      ]),
  })
  app.config.warnHandler = warn
  const html = await renderToString(app)
  for (const text of [
    'class="btn-list"',
    'class="avatar"',
    'background-image:url(&quot;',
    'class="avatar-list"',
    'aria-label="8 more"',
    '+8',
    'class="tag-list"',
    'class="btn-close" type="button"',
    'aria-label="Remove Design"',
    'class="status-dot"',
    'aria-label="Offline"',
  ])
    expect(html).toContain(text)
  const link = html.match(/<a\b[^>]*>[\s\S]*?<\/a>/)?.[0]
  expect(link).toBeDefined()
  expect(link).toContain('class="visually-hidden"> Ana Lopez</span>')
  expect(link?.match(/^<a\b[^>]*>/)?.[0]).not.toContain('aria-label=')
  expect(warn).not.toHaveBeenCalled()
})

test.each([
  ['  Design  ', 'Design', 'Remove Design'],
  [5 as unknown as string, '', 'Remove'],
])('tag label %j renders normalized text and remove name in SSR', async (label, text, name) => {
  const html = await renderToString(
    createSSRApp({ render: () => h(library.TTag, { label, removable: true }) }),
  )
  expect(html.replace(/<[^>]*>/g, '')).toBe(text)
  expect(html).toContain(`aria-label="${name}"`)
})

test('avatar CSS strings stay quoted in SSR', async () => {
  expect(library).toHaveProperty('TAvatar')
  const warn = vi.fn()
  const app = createSSRApp({
    render: () =>
      h(library.TAvatar, {
        src: 'x"); color: rgb(255, 0, 0); --probe: ("y',
        label: 'Ana Lopez',
      }),
  })
  app.config.warnHandler = warn
  const html = await renderToString(app)
  expect(html).toContain(
    'style="background-image:url(&quot;x\\&quot;); color: rgb(255, 0, 0); --probe: (\\&quot;y&quot;);"',
  )
  expect(html).not.toContain('url(&quot;x&quot;); color:')
  expect(warn).not.toHaveBeenCalled()
})

test.each(['TAlert', 'TSpinner', 'TProgress', 'TPlaceholder', 'TEmpty'])(
  '%s is a public feedback export',
  (name) => {
    expect(library).toHaveProperty(name)
  },
)

test('feedback exports render without warnings or browser globals', async () => {
  const warn = vi.fn()
  const app = createSSRApp({
    render: () =>
      h('main', [
        h(
          library.TAlert,
          { title: 'Upload failed', level: 2, dismissible: true },
          {
            icon: () => h('svg', { class: 'icon', viewBox: '0 0 24 24' }),
            default: () => 'Try again',
          },
        ),
        h(library.TSpinner, { label: 'Loading projects' }),
        h(library.TProgress, { value: 40, label: 'Storage' }),
        h(library.TProgress, {
          segments: [
            { value: 30, label: 'Used' },
            { value: 20, label: 'Reserved' },
          ],
        }),
        h(library.TPlaceholder, { animation: 'glow' }),
        h(
          library.TEmpty,
          { header: '404', title: 'No projects yet', subtitle: 'Create a project' },
          {
            icon: () => h('svg', { viewBox: '0 0 24 24' }),
            illustration: () =>
              h('svg', { role: 'img', 'aria-label': 'Empty folder', viewBox: '0 0 24 24' }, [
                h('circle', { cx: 12, cy: 12, r: 6 }),
              ]),
            action: () => h(library.TButton, null, () => 'Create project'),
          },
        ),
      ]),
  })
  app.config.warnHandler = warn
  const html = await renderToString(app)
  for (const text of [
    '<h2 class="alert-heading">',
    'btn-close',
    'role="status"',
    'role="progressbar"',
    'width:40%',
    'progress-stacked',
    'placeholder-glow',
    'empty-title',
  ])
    expect(html).toContain(text)
  expect(warn).not.toHaveBeenCalled()
})

test('alert level defaults and invalid values use h4 without an empty description', async () => {
  for (const level of [undefined, 9] as const) {
    const warn = vi.fn()
    const app = createSSRApp({
      render: () => h(library.TAlert, { title: 'Saved', level } as never),
    })
    app.config.warnHandler = warn
    const html = await renderToString(app)
    expect(html).toContain('<h4 class="alert-heading">')
    expect(html).not.toContain('alert-description')
    expect(warn).not.toHaveBeenCalled()
  }
})

test('closed alert renders only a comment without warnings', async () => {
  const warn = vi.fn()
  const app = createSSRApp({ render: () => h(library.TAlert, { open: false }) })
  app.config.warnHandler = warn
  const html = await renderToString(app)
  expect(html).toBe('<!---->')
  expect(html).not.toContain('class="alert')
  expect(warn).not.toHaveBeenCalled()
})

test('indeterminate progress omits the current value without warnings', async () => {
  const warn = vi.fn()
  const app = createSSRApp({ render: () => h(library.TProgress, { indeterminate: true }) })
  app.config.warnHandler = warn
  const html = await renderToString(app)
  expect(html).toContain('progress-bar-indeterminate')
  expect(html).not.toContain('aria-valuenow')
  expect(warn).not.toHaveBeenCalled()
})

test('decorative spinner is hidden without a status role or warnings', async () => {
  const warn = vi.fn()
  const app = createSSRApp({ render: () => h(library.TSpinner, { decorative: true }) })
  app.config.warnHandler = warn
  const html = await renderToString(app)
  expect(html).toContain('aria-hidden="true"')
  expect(html).not.toContain('role="status"')
  expect(warn).not.toHaveBeenCalled()
})

test.each([
  { segments: [null, { value: 30, label: 'Used' }, undefined], stacked: true },
  { segments: [null], stacked: false },
])('progress filters non-object segments without warnings: %j', async ({ segments, stacked }) => {
  const warn = vi.fn()
  const app = createSSRApp({ render: () => h(library.TProgress, { segments } as never) })
  app.config.warnHandler = warn
  const html = await renderToString(app)
  expect(html.includes('progress-stacked')).toBe(stacked)
  expect(html.match(/role="progressbar"/g)).toHaveLength(1)
  expect(html).toContain(stacked ? 'aria-label="Used"' : 'aria-label="Progress"')
  expect(html).toContain(stacked ? 'aria-valuenow="30"' : 'aria-valuenow="0"')
  expect(warn).not.toHaveBeenCalled()
})

test('carousel renders its slides on the server with no rotation, timers or warnings', async () => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'setInterval'] })
  try {
    const warn = vi.fn()
    const app = createSSRApp({
      render: () =>
        h(library.TCarousel, {
          slides: [{ src: '/a.png', alt: 'First', title: 'One' }, { src: '/b.png' }],
          autoplay: true,
          indicators: 'thumb',
        }),
    })
    app.config.warnHandler = warn
    const html = await renderToString(app)
    for (const text of [
      'class="carousel"',
      'aria-roledescription="carousel"',
      'aria-label="2 of 2"',
      'background-image:url(&quot;/b.png&quot;)',
      'class="carousel-control-next"',
      'aria-live="polite"',
    ])
      expect(html).toContain(text)
    // The server renderer puts bound classes before static ones.
    expect(html).toMatch(
      /class="active carousel-item" role="group" aria-roledescription="slide" aria-label="1 of 2"/,
    )
    expect(html).toMatch(/class="carousel-indicators-thumb carousel-indicators"/)
    expect(html).not.toContain('btn-sm')
    expect(vi.getTimerCount()).toBe(0)
    expect(warn).not.toHaveBeenCalled()
  } finally {
    vi.useRealTimers()
  }
})

test('toast renders open on the server with its markup and no timers or warnings', async () => {
  vi.useFakeTimers({ toFake: ['setTimeout'] })
  try {
    const warn = vi.fn()
    const app = createSSRApp({
      render: () =>
        h(library.TToast, { open: true, title: 'Drafts', meta: 'now', message: 'Saved', color: 'success' }),
    })
    app.config.warnHandler = warn
    // Fragment markers are Vue's; the outer <template> is how Vue serves an appear transition for hydration.
    const html = (await renderToString(app)).replaceAll(/<!--[[\]]-->/g, '')
    for (const text of [
      'role="status"',
      'aria-live="polite"',
      'aria-atomic="true"',
      '<strong class="me-auto">Drafts</strong>',
      '<small>now</small>',
      'aria-label="Close"',
      '<div class="toast-body">Saved</div>',
    ])
      expect(html).toContain(text)
    // The server renderer puts bound classes before static ones.
    expect(html).toMatch(/class="toast fade show toast-success"|class="toast-success toast fade show"/)
    expect(vi.getTimerCount()).toBe(0)
    expect(warn).not.toHaveBeenCalled()
  } finally {
    vi.useRealTimers()
  }
})

test('toast host renders its slot and an empty region, and a server show is already closed', async () => {
  const warn = vi.fn()
  let handle: ReturnType<ReturnType<typeof library.useToast>['show']> | undefined
  const Child = defineComponent({
    setup() {
      handle = library.useToast().show({ message: 'Saved' })
      return () => h('p', 'Draft list')
    },
  })
  const app = createSSRApp({ render: () => h(library.TToastHost, null, () => h(Child)) })
  app.config.warnHandler = warn
  const html = await renderToString(app)
  expect(html).toContain('<p>Draft list</p>')
  expect(html).toMatch(/class="[^"]*toast-container[^"]*" role="region" aria-label="Notifications"/)
  expect(html).not.toMatch(/class="[^"]*\btoast\b[^-]/)
  await expect(handle?.closed).resolves.toBeUndefined()
  expect(warn).not.toHaveBeenCalled()
})

test.each([false, true])(
  'tabs render the shown panel on the server, card=%s, without warnings',
  async (card) => {
    const warn = vi.fn()
    const app = createSSRApp({
      render: () =>
        h(
          library.TTabs,
          {
            items: [
              { value: 'home', label: 'Home' },
              { value: 'my profile', label: 'Profile' },
            ],
            modelValue: 'my profile',
            card,
          },
          { panel: ({ item }: { item: { label: string } }) => h('p', `${item.label} panel`) },
        ),
    })
    app.config.warnHandler = warn
    const html = await renderToString(app)
    expect(html).toContain('role="tablist"')
    expect(html).toContain(card ? 'class="nav nav-tabs card-header-tabs"' : 'class="nav nav-tabs"')
    expect(html.includes('class="card-header"')).toBe(card)
    expect(html.includes('class="card-body"')).toBe(card)
    expect(html).toMatch(/<button class="nav-link active"[^>]*aria-selected="true"[^>]*>(<!--\[-->)*Profile/)
    expect(html).toMatch(
      /aria-labelledby="[^"]*my%0020profile"[^>]*class="tab-pane active show">(<!--\[-->)*<p>Profile panel<\/p>/,
    )
    expect(html).not.toContain('Home panel')
    expect(html).not.toMatch(/id="[^"]*\s[^"]*"/)
    expect(warn).not.toHaveBeenCalled()
  },
)

test('segmented control renders a radio group with the checked option on the server without warnings', async () => {
  const warn = vi.fn()
  const app = createSSRApp({
    render: () =>
      h(library.TSegmentedControl, {
        options: [
          { value: 'daily', label: 'Daily' },
          { value: 'weekly', label: 'Weekly', disabled: true },
        ],
        label: 'Period',
        modelValue: 'daily',
        size: 'sm',
      }),
  })
  app.config.warnHandler = warn
  const html = await renderToString(app)
  expect(html).toMatch(/^<div role="radiogroup" class="nav nav-segmented nav-sm" aria-label="Period"/)
  expect(html).toMatch(
    /<button type="button" role="radio" class="nav-link active" aria-checked="true"[^>]*>(<!--\[-->)*Daily/,
  )
  expect(html).toMatch(
    /<button type="button" role="radio" class="nav-link" aria-checked="false" disabled[^>]*>(<!--\[-->)*Weekly/,
  )
  expect(warn).not.toHaveBeenCalled()
})

test('nav overflow renders every item, wrapping, with no menu on the server and without warnings', async () => {
  const warn = vi.fn()
  const app = createSSRApp({
    render: () =>
      h(library.TNavOverflow, {
        items: [
          { value: 'overview', label: 'Overview', href: '/overview' },
          { value: 'members', label: 'Members', href: '/members' },
          { value: 'audit', label: 'Audit log', disabled: true },
        ],
        label: 'Sections',
        modelValue: 'members',
      }),
  })
  app.config.warnHandler = warn
  const html = await renderToString(app)
  expect(html).toMatch(/^<nav aria-label="Sections"><ul class="nav nav-tabs">/)
  expect(html).toContain('<a class="nav-link" href="/overview">')
  expect(html).toMatch(/<a class="nav-link active" href="\/members" aria-current="page">(<!--\[-->)*Members/)
  expect(html).toMatch(/<button type="button" class="nav-link" disabled>(<!--\[-->)*Audit log/)
  // The row is fitted only once it can be measured in the browser, so the server sends no trigger.
  expect(html).not.toContain('dropdown')
  expect(html).not.toContain('nowrap')
  expect(warn).not.toHaveBeenCalled()
})

test.each([false, true])(
  'collapse renders its panel on the server, open=%s, without warnings',
  async (open) => {
    const warn = vi.fn()
    const app = createSSRApp({
      render: () =>
        h(
          library.TCollapse,
          { modelValue: open },
          {
            trigger: () => h('button', { type: 'button', class: 'btn' }, 'Details'),
            default: () => h('p', 'Shipping details'),
          },
        ),
    })
    app.config.warnHandler = warn
    const html = await renderToString(app)
    const id = /<div id="([^"]+)"/.exec(html)?.[1]
    expect(id).toBeDefined()
    expect(html).toContain(`aria-controls="${String(id)}"`)
    expect(html).toContain(`aria-expanded="${String(open)}"`)
    // A closed panel is in the page, hidden; an open one shows.
    expect(html).toMatch(
      new RegExp(
        `<div id="${String(id)}" class="${open ? 'collapse show" style=""' : 'collapse" style="display:none;"'}>(<!--\\[-->)*<p>Shipping details</p>`,
      ),
    )
    expect(warn).not.toHaveBeenCalled()
  },
)

test('accordion renders every section, the open one shown, on the server without warnings', async () => {
  const warn = vi.fn()
  const app = createSSRApp({
    render: () =>
      h(
        library.TAccordion,
        {
          items: [
            { value: 'design', title: 'Design' },
            { value: 'theme', title: 'Theme', disabled: true },
          ],
          modelValue: 'design',
          variant: 'flush',
          level: 3,
        },
        { panel: ({ item }: { item: { title: string } }) => h('p', `${item.title} answer`) },
      ),
  })
  app.config.warnHandler = warn
  const html = await renderToString(app)
  expect(html).toMatch(/^<div class="accordion accordion-flush"/)
  expect(html.match(/<h3 [^>]*class="accordion-header"/g)).toHaveLength(2)
  expect(html).toMatch(
    /<button [^>]*aria-expanded="true"[^>]*class="accordion-button">(<!--(\[|v-if)-->)*Design/,
  )
  expect(html).toMatch(
    /<button [^>]*aria-expanded="false"[^>]* disabled [^>]*class="accordion-button collapsed">(<!--(\[|v-if)-->)*Theme/,
  )
  expect(html).toMatch(
    /class="accordion-collapse collapse show" role="region"[^>]*>(<!--\[-->)*<div class="accordion-body">(<!--\[-->)*<p>Design answer/,
  )
  expect(html).toMatch(
    /class="accordion-collapse collapse" role="region"[^>]*style="display:none;">(<!--\[-->)*<div class="accordion-body">(<!--\[-->)*<p>Theme answer/,
  )
  // Each button and panel names the other by id.
  const links = [...html.matchAll(/aria-controls="([^"]+)"[^>]*id="([^"]+)"/g)]
  expect(links).toHaveLength(2)
  for (const [, panel, button] of links) {
    expect(html).toContain(`<div id="${String(panel)}" class="accordion-collapse`)
    expect(html).toContain(`aria-labelledby="${String(button)}"`)
  }
  expect(warn).not.toHaveBeenCalled()
})

test.each([false, true])(
  'tooltip renders only its trigger on the server, open=%s, without warnings',
  async (open) => {
    const warn = vi.fn()
    const app = createSSRApp({
      render: () =>
        h(
          library.TTooltip,
          { open, text: 'Saves the draft', class: 'ms-2' },
          { trigger: () => h('button', { type: 'button', class: 'btn' }, 'Save') },
        ),
    })
    app.config.warnHandler = warn
    const ctx: SSRContext = {}
    const html = await renderToString(app, ctx)
    // The tooltip shows only once mounted, so the server sends the trigger alone and no description.
    expect(html).toMatch(/^(<!--\[-->)*<button class="ms-2 btn" type="button">Save<\/button>/)
    expect(html).not.toContain('tooltip')
    expect(html).not.toContain('aria-describedby')
    expect(ctx.teleports).toBeUndefined()
    expect(warn).not.toHaveBeenCalled()
  },
)

test.each([false, true])(
  'popover renders only its trigger on the server, open=%s, without warnings',
  async (open) => {
    const warn = vi.fn()
    const app = createSSRApp({
      render: () => h(library.TPopover, { open, label: 'Shipping', title: 'Shipping', content: 'Two days.' }),
    })
    app.config.warnHandler = warn
    const ctx: SSRContext = {}
    const html = await renderToString(app, ctx)
    expect(html).toContain(
      `<button aria-haspopup="dialog" aria-expanded="${String(open)}" type="button" class="btn">Shipping</button>`,
    )
    expect(html).not.toContain('popover')
    expect(html).not.toContain('aria-controls')
    expect(html).not.toContain('Two days.')
    expect(ctx.teleports).toBeUndefined()
    expect(warn).not.toHaveBeenCalled()
  },
)

test('form field, input and textarea render linked markup without warnings', async () => {
  const warn = vi.fn()
  const app = createSSRApp({
    render: () => [
      h(
        library.TFormField,
        {
          label: 'Email',
          hint: 'We never share it.',
          feedback: 'Enter an email.',
          invalid: true,
          required: true,
        },
        { default: () => h(library.TInput, { type: 'email', modelValue: 'a@b.c', size: 'sm' }) },
      ),
      h(
        library.TFormField,
        { label: 'Notes', controlId: 'notes', feedback: 'Looks good.', valid: true },
        { default: () => h(library.TTextarea, { rows: 3, modelValue: 'Some text' }) },
      ),
    ],
  })
  app.config.warnHandler = warn
  const html = await renderToString(app)
  const id = /<label class="form-label required" for="([^"]+)"/.exec(html)?.[1]
  expect(id).toBeTruthy()
  expect(html).toContain(
    `<input id="${String(id)}" value="a@b.c" type="email" class="form-control form-control-sm is-invalid" required aria-invalid="true" aria-describedby="${String(id)}-feedback ${String(id)}-hint">`,
  )
  expect(html).toContain(
    `<div id="${String(id)}-feedback" class="invalid-feedback d-block">Enter an email.</div>`,
  )
  expect(html).toContain(`<div id="${String(id)}-hint" class="form-text">We never share it.</div>`)
  expect(html).toContain('<label class="form-label" for="notes">')
  expect(html).toMatch(
    /<textarea id="notes" rows="3" class="form-control is-valid" aria-describedby="notes-feedback">Some text<\/textarea>/,
  )
  expect(html).toContain('<div id="notes-feedback" class="valid-feedback d-block">Looks good.</div>')
  expect(warn).not.toHaveBeenCalled()
})

test('checks, a check group, a radio group and a switch render Tabler markup without warnings', async () => {
  const warn = vi.fn()
  const options = [
    { value: 'a', label: 'Alpha', description: 'First.' },
    { value: 'b', label: 'Beta', disabled: true },
  ]
  const app = createSSRApp({
    render: () => [
      h(
        library.TFormField,
        { controlId: 'terms', feedback: 'Accept them.', invalid: true, required: true },
        { default: () => h(library.TCheck, { label: 'I accept', modelValue: true, class: 'mb-0' }) },
      ),
      h(library.TCheck, { label: 'Letters', options, modelValue: ['a'], inline: true, name: 'letters' }),
      h(library.TRadio, { label: 'Pick', options, modelValue: 'a', name: 'pick' }),
      h(library.TSwitch, { label: 'Wifi', modelValue: false, description: 'Off saves power.' }),
      h(library.TRadio, { label: 'Unnamed', options, 'data-unnamed': '' }),
    ],
  })
  app.config.warnHandler = warn
  const html = await renderToString(app)
  expect(html).toContain(
    '<label class="form-check mb-0"><input id="terms" type="checkbox" class="form-check-input is-invalid" checked required aria-invalid="true" aria-describedby="terms-feedback"><span class="form-check-label required"><!--[-->I accept<!--]--></span><!----></label>',
  )
  const groups = [...html.matchAll(/<div role="(group|radiogroup)" aria-labelledby="([^"]+)"/g)]
  expect(groups.map((match) => match[1])).toEqual(['group', 'radiogroup', 'radiogroup'])
  for (const match of groups) expect(html).toContain(`<div id="${String(match[2])}" class="form-label">`)
  expect(html).toContain(
    '<label class="form-check form-check-inline"><input type="checkbox" class="form-check-input" value="a" checked name="letters"><span class="form-check-label">Alpha</span><span class="form-check-description">First.</span></label>',
  )
  expect(html).toContain('<input type="checkbox" class="form-check-input" value="b" name="letters" disabled>')
  expect(html).toContain('<input type="radio" class="form-check-input" value="a" checked name="pick">')
  expect(html).toContain('<input type="radio" class="form-check-input" value="b" name="pick" disabled>')
  expect(html).toContain(
    '<label class="form-check form-switch"><input type="checkbox" role="switch" class="form-check-input"><span class="form-check-label"><!--[-->Wifi<!--]--></span><span class="form-check-description">Off saves power.</span></label>',
  )
  // With no name of the app's, a radio group's generated name is rendered on the server, one for all its radios.
  const unnamed =
    /<div role="radiogroup" aria-labelledby="[^"]+" data-unnamed>(.*?)<\/div><!--\]-->$/.exec(html)?.[1] ?? ''
  const names = [...unnamed.matchAll(/<input type="radio"[^>]* name="([^"]+)"/g)].map((match) => match[1])
  expect(names).toHaveLength(2)
  expect(new Set(names).size).toBe(1)
  expect(names[0]).not.toBe('pick')
  expect(warn).not.toHaveBeenCalled()
})

test('a select and select groups render Tabler markup without warnings', async () => {
  const warn = vi.fn()
  const options = [
    { value: 'a', label: 'Alpha', description: 'First.' },
    { value: 'b', label: 'Beta', disabled: true },
  ]
  const app = createSSRApp({
    render: () => [
      h(
        library.TFormField,
        { controlId: 'fruit', label: 'Fruit', feedback: 'Pick one.', invalid: true, required: true },
        {
          default: () =>
            h(library.TSelect, { options, modelValue: 'a', placeholder: 'Pick', size: 'sm', name: 'fruit' }),
        },
      ),
      h(
        library.TSelect,
        { modelValue: undefined, placeholder: 'Pick', 'aria-label': 'Letter' },
        {
          default: () => [h('option', { value: 'x' }, 'X')],
        },
      ),
      h(library.TSelectGroup, { label: 'Pick', options, modelValue: 'a', name: 'pick', variant: 'pills' }),
      h(library.TSelectGroup, {
        label: 'Many',
        options,
        modelValue: ['a'],
        multiple: true,
        variant: 'boxes',
      }),
    ],
  })
  app.config.warnHandler = warn
  const html = await renderToString(app)
  expect(html).toContain(
    '<select id="fruit" class="form-select form-select-sm is-invalid" required aria-invalid="true" aria-describedby="fruit-feedback" name="fruit"><option value="">Pick</option><!--[--><option value="a" selected>Alpha</option><option value="b" disabled>Beta</option><!--]--></select>',
  )
  expect(html).toContain(
    '<select class="form-select" aria-label="Letter"><option value="" selected>Pick</option><!--[--><option value="x">X</option><!--]--></select>',
  )
  const groups = [...html.matchAll(/<div role="(group|radiogroup)" aria-labelledby="([^"]+)">/g)]
  expect(groups.map((match) => match[1])).toEqual(['radiogroup', 'group'])
  for (const match of groups) expect(html).toContain(`<div id="${String(match[2])}" class="form-label">`)
  expect(html).toContain(
    '<div class="form-selectgroup form-selectgroup-pills"><!--[--><label class="form-selectgroup-item"><input type="radio" class="form-selectgroup-input" value="a" checked name="pick"><span class="form-selectgroup-label">Alpha</span></label>',
  )
  expect(html).toContain(
    '<label class="form-selectgroup-item flex-fill"><input type="checkbox" class="form-selectgroup-input" value="a" checked><span class="form-selectgroup-label d-flex align-items-center p-3"><span class="me-3"><span class="form-selectgroup-check"></span></span><span class="form-selectgroup-label-content"><span class="form-selectgroup-title d-block">Alpha</span><span class="d-block text-secondary">First.</span></span></span></label>',
  )
  expect(html).toContain('<input type="checkbox" class="form-selectgroup-input" value="b" disabled>')
  expect(warn).not.toHaveBeenCalled()
})

test.each(['constructor', '__proto__', 'toString', 'unknown'])(
  'a select and a select group ignore an unsupported size or variant %s',
  async (key) => {
    const warn = vi.fn()
    const options = [{ value: 'a', label: 'Alpha' }]
    const app = createSSRApp({
      render: () => [
        h(library.TSelect, { options, modelValue: 'a', size: key, 'aria-label': 'Letter' } as never),
        h(library.TSelectGroup, {
          label: 'Pick',
          options,
          modelValue: 'a',
          variant: key,
          name: 'pick',
        } as never),
      ],
    })
    app.config.warnHandler = warn
    const html = await renderToString(app)
    expect(html).toContain('<select class="form-select" aria-label="Letter">')
    expect(html).toContain('<div class="form-selectgroup">')
    expect(warn).not.toHaveBeenCalled()
  },
)

test('a select group inside a field renders its generated radio name, required radios and the field description', async () => {
  const warn = vi.fn()
  const options = [
    { value: 'a', label: 'Alpha' },
    { value: 'b', label: 'Beta' },
  ]
  const app = createSSRApp({
    render: () =>
      h(
        library.TFormField,
        { controlId: 'pick', feedback: 'Pick one.', invalid: true, required: true },
        { default: () => h(library.TSelectGroup, { label: 'Pick', options, modelValue: undefined }) },
      ),
  })
  app.config.warnHandler = warn
  const html = await renderToString(app)
  const group = /<div role="radiogroup" aria-labelledby="([^"]+)" aria-describedby="pick-feedback">/.exec(
    html,
  )
  expect(group).not.toBeNull()
  expect(html).toContain(`<div id="${String(group?.[1])}" class="form-label required">`)
  const names = [
    ...html.matchAll(
      /<input type="radio" class="form-selectgroup-input" value="[ab]" name="([^"]+)" required aria-invalid="true">/g,
    ),
  ]
  expect(names).toHaveLength(2)
  expect(names[0]?.[1]).toBe(names[1]?.[1])
  expect(names[0]?.[1]).toMatch(/^v-/)
  expect(warn).not.toHaveBeenCalled()
})

test('input groups and ranges render Tabler markup without warnings', async () => {
  const warn = vi.fn()
  const app = createSSRApp({
    render: () => [
      h(
        library.TFormField,
        { controlId: 'user', label: 'Username', feedback: 'Taken.', invalid: true },
        {
          default: () =>
            h(
              library.TInputGroup,
              { prepend: '@', flat: true, size: 'sm' },
              {
                default: () => h(library.TInput, { modelValue: 'ada' }),
                append: () => h(library.TInputGroupText, null, { default: () => '.dev' }),
              },
            ),
        },
      ),
      h(
        library.TInputGroup,
        { append: '%', size: 'md' },
        { default: () => h('input', { class: 'form-control' }) },
      ),
      h(
        library.TFormField,
        { controlId: 'volume', label: 'Volume', hint: 'Ten is loud.', required: true },
        { default: () => h(library.TRange, { modelValue: 30, min: 0, max: 100, step: 10, invalid: true }) },
      ),
      h(library.TRange, { modelValue: undefined, 'aria-label': 'Balance' }),
    ],
  })
  app.config.warnHandler = warn
  const html = await renderToString(app)
  expect(html).toContain(
    '<div class="input-group input-group-sm input-group-flat"><!--[--><span class="input-group-text">@</span><!--]--><!--[--><input id="user" value="ada" type="text" class="form-control is-invalid" aria-invalid="true" aria-describedby="user-feedback"><!--]--><!--[--><span class="input-group-text"><!--[-->.dev<!--]--></span><!--]--></div>',
  )
  expect(html).toContain(
    '<div class="input-group"><!--[--><!----><!--]--><!--[--><input class="form-control"><!--]--><!--[--><span class="input-group-text">%</span><!--]--></div>',
  )
  expect(html).toContain(
    '<input id="volume" type="range" class="form-range" value="30" min="0" max="100" step="10" aria-invalid="true" aria-describedby="volume-hint">',
  )
  expect(html).toContain('<input type="range" class="form-range" aria-label="Balance">')
  expect(html).not.toContain('required>')
  expect(warn).not.toHaveBeenCalled()
})

test('an input group renders markup-like text as text', async () => {
  const app = createSSRApp({
    render: () =>
      h(
        library.TInputGroup,
        { prepend: '<img src=x onerror=alert(1)>', append: '"><b>x</b>' },
        { default: () => h('input', { class: 'form-control', 'aria-label': 'User' }) },
      ),
  })
  const html = await renderToString(app)
  expect(html).toContain('<span class="input-group-text">&lt;img src=x onerror=alert(1)&gt;</span>')
  expect(html).toContain('<span class="input-group-text">&quot;&gt;&lt;b&gt;x&lt;/b&gt;</span>')
  expect(html).not.toContain('<img')
  expect(html).not.toContain('<b>')
})

test.each(['constructor', '__proto__', 'toString', 'unknown'])(
  'an input group ignores an unsupported size %s',
  async (key) => {
    const warn = vi.fn()
    const app = createSSRApp({
      render: () =>
        h(library.TInputGroup, { prepend: '@', size: key } as never, {
          default: () => h('input', { class: 'form-control', 'aria-label': 'User' }),
        }),
    })
    app.config.warnHandler = warn
    const html = await renderToString(app)
    expect(html).toContain('<div class="input-group"><!--[--><span class="input-group-text">@</span>')
    expect(warn).not.toHaveBeenCalled()
  },
)

test('image checks, colour inputs and file inputs render Tabler markup without warnings', async () => {
  const warn = vi.fn()
  const app = createSSRApp({
    render: () => [
      h(library.TImageCheck, {
        label: 'Layout',
        options: [
          { value: 'grid', label: 'Grid', src: '/grid.png' },
          { value: 'list', label: 'List', src: '/list.png', disabled: true },
        ],
        modelValue: 'grid',
        name: 'layout',
        columns: 4,
        captions: true,
      }),
      h(
        library.TImageCheck,
        { label: 'People', options: [{ value: 'ada', label: 'Ada' }], modelValue: ['ada'], multiple: true },
        {
          image: ({ option }: { option: { label: string } }) => h('span', { class: 'avatar' }, option.label),
        },
      ),
      h(library.TColorInput, {
        label: 'Colour',
        options: [
          { value: 'ink', label: 'Ink', color: 'dark' },
          { value: 'paper', label: 'Paper', color: 'white' },
        ],
        modelValue: 'paper',
        name: 'colour',
        rounded: true,
      }),
      h(
        library.TFormField,
        { controlId: 'cv', label: 'CV', feedback: 'Too large.', invalid: true, required: true },
        { default: () => h(library.TFileInput, { modelValue: [], accept: '.pdf', size: 'sm' }) },
      ),
      h(library.TFileInput, { multiple: true, 'aria-label': 'Scans' }),
    ],
  })
  app.config.warnHandler = warn
  const html = await renderToString(app)
  expect(html).toContain(
    '<div class="row g-2"><!--[--><div class="col-3"><label class="form-imagecheck"><input type="radio" class="form-imagecheck-input" value="grid" checked name="layout" aria-label="Grid"><span class="form-imagecheck-figure"><img src="/grid.png" alt="" class="form-imagecheck-image"><span class="form-imagecheck-caption">Grid</span></span></label></div>',
  )
  expect(html).toContain(
    '<input type="radio" class="form-imagecheck-input" value="list" name="layout" disabled aria-label="List">',
  )
  expect(html).toContain(
    '<label class="form-imagecheck"><input type="checkbox" class="form-imagecheck-input" value="ada" checked aria-label="Ada"><span class="form-imagecheck-figure"><span class="form-imagecheck-image"><!--[--><span class="avatar">Ada</span><!--]--></span><!----></span></label>',
  )
  expect(html).toContain(
    '<div class="col-auto"><label class="form-colorinput"><input type="radio" class="form-colorinput-input" value="ink" name="colour" aria-label="Ink"><span class="form-colorinput-color bg-dark rounded-circle"></span></label></div>',
  )
  expect(html).toContain(
    '<label class="form-colorinput form-colorinput-light"><input type="radio" class="form-colorinput-input" value="paper" checked name="colour" aria-label="Paper"><span class="form-colorinput-color bg-white rounded-circle"></span></label>',
  )
  expect(html).toContain(
    '<input id="cv" type="file" class="form-control form-control-sm is-invalid" accept=".pdf" required aria-invalid="true" aria-describedby="cv-feedback">',
  )
  expect(html).toContain('<input type="file" class="form-control" multiple aria-label="Scans">')
  const groups = [...html.matchAll(/<div role="(group|radiogroup)" aria-labelledby="([^"]+)">/g)]
  expect(groups.map((match) => match[1])).toEqual(['radiogroup', 'group', 'radiogroup'])
  for (const match of groups) expect(html).toContain(`<div id="${String(match[2])}" class="form-label">`)
  expect(warn).not.toHaveBeenCalled()
})

test('an image check and a colour input inside a field render a generated radio name, required radios and the description', async () => {
  const warn = vi.fn()
  const app = createSSRApp({
    render: () => [
      h(
        library.TFormField,
        { controlId: 'layout', feedback: 'Pick one.', invalid: true, required: true },
        {
          default: () =>
            h(library.TImageCheck, {
              label: 'Layout',
              options: [
                { value: 'a', label: 'A', src: '/a.png' },
                { value: 'b', label: 'B', src: '/b.png' },
              ],
              modelValue: undefined,
            }),
        },
      ),
      h(
        library.TFormField,
        { controlId: 'colour', hint: 'Any.', required: true },
        {
          default: () =>
            h(library.TColorInput, {
              label: 'Colour',
              options: [{ value: 'red', label: 'Red', color: 'red' }],
              modelValue: [],
              multiple: true,
            }),
        },
      ),
    ],
  })
  app.config.warnHandler = warn
  const html = await renderToString(app)
  const group = /<div role="radiogroup" aria-labelledby="([^"]+)" aria-describedby="layout-feedback">/.exec(
    html,
  )
  expect(group).not.toBeNull()
  expect(html).toContain(`<div id="${String(group?.[1])}" class="form-label required">`)
  const names = [
    ...html.matchAll(
      /<input type="radio" class="form-imagecheck-input" value="[ab]" name="([^"]+)" required aria-label="[AB]" aria-invalid="true">/g,
    ),
  ]
  expect(names).toHaveLength(2)
  expect(names[0]?.[1]).toBe(names[1]?.[1])
  expect(names[0]?.[1]).toMatch(/^v-/)
  expect(html).toMatch(/<div role="group" aria-labelledby="[^"]+" aria-describedby="colour-hint">/)
  expect(html).toContain('<input type="checkbox" class="form-colorinput-input" value="red" aria-label="Red">')
  expect(warn).not.toHaveBeenCalled()
})

test.each(['constructor', '__proto__', 'toString', 'unknown'])(
  'an image check, a colour input and a file input ignore an unsupported columns, colour or size %s',
  async (key) => {
    const warn = vi.fn()
    const app = createSSRApp({
      render: () => [
        h(library.TImageCheck, {
          label: 'Layout',
          options: [{ value: 'a', label: 'A', src: '/a.png' }],
          modelValue: 'a',
          name: 'layout',
          columns: key,
        } as never),
        h(library.TColorInput, {
          label: 'Colour',
          options: [{ value: 'a', label: 'A', color: key }],
          modelValue: 'a',
          name: 'colour',
        } as never),
        h(library.TFileInput, { size: key, 'aria-label': 'File' } as never),
      ],
    })
    app.config.warnHandler = warn
    const html = await renderToString(app)
    expect(html).toContain(
      '<div class="row g-2"><!--[--><div class="col-auto"><label class="form-imagecheck">',
    )
    expect(html).toContain('<span class="form-colorinput-color"></span>')
    expect(html).toContain('<input type="file" class="form-control" aria-label="File">')
    expect(warn).not.toHaveBeenCalled()
  },
)

test('an image check and a colour input render markup-like labels as text', async () => {
  const label = '"><img src=x onerror=alert(1)>'
  const app = createSSRApp({
    render: () => [
      h(library.TImageCheck, {
        label,
        options: [{ value: label, label, src: '/a.png' }],
        modelValue: undefined,
        captions: true,
      }),
      h(library.TColorInput, {
        label,
        options: [{ value: label, label, color: 'red' }],
        modelValue: undefined,
      }),
    ],
  })
  const html = await renderToString(app)
  expect(html).not.toContain('<img src=x')
  expect(html).toContain('aria-label="&quot;&gt;&lt;img src=x onerror=alert(1)&gt;"')
  expect(html).toContain(
    '<span class="form-imagecheck-caption">&quot;&gt;&lt;img src=x onerror=alert(1)&gt;</span>',
  )
})
