import { ConfigProvider, injectConfigProviderContext } from 'reka-ui'
import { afterEach, expect, test } from 'vitest'
import { cleanup, render } from 'vitest-browser-vue'
import { createApp, h, nextTick, ref } from 'vue'
import { provideTablerVue, TConfigProvider, useTablerVue } from '../src/index'
import type { TablerDirection, TablerLocale } from '../src/index'

// Configuration draws no UI, so light and dark themes do not apply.
afterEach(cleanup)

const Reader = {
  setup() {
    const config = useTablerVue()
    return () => h('span', `${config.locale.value.close}|${config.locale.value.cancel}|${config.dir.value}`)
  },
}

test('uses English and ltr without a provider', async () => {
  const screen = await render(Reader)
  expect(screen.container.textContent).toBe('Close|Cancel|ltr')
})

test('overrides locale and direction without adding an element or DOM direction', async () => {
  const screen = await render(TConfigProvider, {
    props: { locale: { close: 'Schliessen', cancel: 'Abbrechen' }, dir: 'rtl' },
    slots: { default: () => h(Reader) },
  })
  expect(screen.container.textContent).toBe('Schliessen|Abbrechen|rtl')
  expect(screen.container.children).toHaveLength(1)
  expect(screen.container.firstElementChild?.tagName).toBe('SPAN')
  expect(screen.container.querySelector('[dir]')).toBeNull()
})

test('keeps the default for a missing locale key', async () => {
  const screen = await render(TConfigProvider, {
    props: { locale: { close: 'Fermer' } },
    slots: { default: () => h(Reader) },
  })
  expect(screen.container.textContent).toBe('Fermer|Cancel|ltr')
})

test('inherits the nearest ancestor locale keys and direction', async () => {
  const screen = await render(TConfigProvider, {
    props: { locale: { close: 'Fermer' }, dir: 'rtl' },
    slots: {
      default: () => h(TConfigProvider, { locale: { cancel: 'Annuler' } }, () => h(Reader)),
    },
  })
  expect(screen.container.textContent).toBe('Fermer|Annuler|rtl')
})

test('keeps refs and getters reactive through provideTablerVue', async () => {
  const locale = ref<Partial<TablerLocale> | undefined>({ close: 'First' })
  const dir = ref<TablerDirection | undefined>('rtl')
  const Parent = {
    setup() {
      provideTablerVue({ locale, dir: () => dir.value })
      return () => h(Reader)
    },
  }
  const screen = await render(Parent)
  expect(screen.container.textContent).toBe('First|Cancel|rtl')
  locale.value = { close: 'Second', cancel: 'Stop' }
  dir.value = 'ltr'
  await nextTick()
  expect(screen.container.textContent).toBe('Second|Stop|ltr')
  locale.value = undefined
  dir.value = undefined
  await nextTick()
  expect(screen.container.textContent).toBe('Close|Cancel|ltr')
})

test('updates nested component props and inherited Reka direction', async () => {
  const screen = await render(TConfigProvider, {
    props: { locale: { close: 'First' }, dir: 'rtl' },
    slots: {
      default: () => h(TConfigProvider, {}, () => [h(Reader), h(RekaReader)]),
    },
  })
  expect(screen.container.textContent).toBe('First|Cancel|rtlrtl')
  await screen.rerender({ locale: { close: 'Second' }, dir: 'ltr' })
  expect(screen.container.textContent).toBe('Second|Cancel|ltrltr')
})

test('rejects non-string locale values, unknown keys and invalid direction', async () => {
  const Invalid = {
    setup() {
      provideTablerVue({
        locale: { close: 42, cancel: null, extra: 'Ignored' } as unknown as Partial<TablerLocale>,
        dir: 'up' as TablerDirection,
      })
      return () => h(CheckedReader)
    },
  }
  const CheckedReader = {
    setup() {
      const config = useTablerVue()
      expect(config.locale.value).toEqual({
        close: 'Outer close',
        cancel: 'Outer cancel',
        pagination: 'Pagination',
        previous: 'Previous',
        next: 'Next',
        pageLabel: 'Page {page}',
        rowsPerPage: 'Rows per page',
        showing: 'Showing {from} to {to} of {total}',
        noResults: 'No results',
        loading: 'Loading',
        retry: 'Retry',
        loadFailed: 'Something went wrong.',
        addFilter: 'Add filter',
        clearFilters: 'Clear all',
        removeFilter: 'Remove filter: {label}',
        filterField: 'Field',
        filterCondition: 'Condition',
        filterValue: 'Value',
        filterAnd: 'and',
        applyFilter: 'Apply',
        filterOpContains: 'contains',
        filterOpEq: 'is',
        filterOpNeq: 'is not',
        filterOpGt: 'greater than',
        filterOpLt: 'less than',
        filterOpAfter: 'after',
        filterOpBefore: 'before',
        filterOpBetween: 'between',
        filterOpPresent: 'is set',
        filterOpAbsent: 'is not set',
        breadcrumb: 'Breadcrumb',
        progressSteps: '{value} of {total} steps',
        signal: 'Signal {level} of {bars}',
        starRating: '{value} out of {max}',
        avatarOverflow: '{count} more',
        remove: 'Remove',
        removeTag: 'Remove {label}',
        progress: 'Progress',
        carousel: 'Carousel',
        slideLabel: '{index} of {total}',
        showSlide: 'Show slide {index}',
        pauseSlides: 'Stop slide rotation',
        playSlides: 'Start slide rotation',
        notifications: 'Notifications',
        more: 'More',
        copy: 'Copy',
        copied: 'Copied',
        passwordStrength: 'Password strength',
        strengthWeak: 'Weak',
        strengthFair: 'Fair',
        strengthGood: 'Good',
        strengthStrong: 'Strong',
        sortableMoved: 'Moved to position {position} of {total}',
        skipToContent: 'Skip to main content',
        navbar: 'Main',
        navbarToggle: 'Toggle navigation',
        sidebar: 'Sidebar',
      })
      return () => h(Reader)
    },
  }
  const screen = await render(TConfigProvider, {
    props: { locale: { close: 'Outer close', cancel: 'Outer cancel' }, dir: 'rtl' },
    slots: { default: () => h(Invalid) },
  })
  expect(screen.container.textContent).toBe('Outer close|Outer cancel|rtl')
})

const RekaReader = {
  setup() {
    // This is Reka's own useDirection fallback when no ConfigProvider exists.
    const context = injectConfigProviderContext({ dir: ref('ltr') })
    return () => h('span', context.dir?.value)
  },
}

test('passes rtl to Reka and preserves its ltr fallback without a provider', async () => {
  const plain = await render(RekaReader)
  expect(plain.container.textContent).toBe('ltr')
  await plain.unmount()
  const screen = await render(TConfigProvider, {
    props: { dir: 'rtl' },
    slots: { default: () => h(RekaReader) },
  })
  expect(screen.container.textContent).toBe('rtl')
})

test('keeps the outer Reka nonce while overriding its direction', async () => {
  const Child = {
    setup() {
      const context = injectConfigProviderContext()
      expect(context.nonce?.value).toBe('abc')
      expect(context.dir?.value).toBe('rtl')
      return () => h('span', [context.nonce?.value, '|', context.dir?.value])
    },
  }
  const screen = await render(ConfigProvider, {
    props: { nonce: 'abc' },
    slots: { default: () => h(TConfigProvider, { dir: 'rtl' }, () => h(Child)) },
  })
  expect(screen.container.textContent).toBe('abc|rtl')
})

test('rejects useTablerVue outside an injection context', () => {
  expect(() => useTablerVue()).toThrow(
    'useTablerVue() must be called in setup() or inside app.runWithContext()',
  )
})

test('provides app configuration to a component and app.runWithContext', async () => {
  const root = document.createElement('div')
  document.body.append(root)
  const app = createApp(Reader)
  const locale = ref({ cancel: 'Stop' })
  const config = provideTablerVue({ locale, dir: 'rtl' }, app)
  try {
    expect(app.runWithContext(() => useTablerVue())).toBe(config)
    app.mount(root)
    expect(root.textContent).toBe('Close|Stop|rtl')
    locale.value = { cancel: 'Wait' }
    await nextTick()
    expect(root.textContent).toBe('Close|Wait|rtl')
  } finally {
    app.unmount()
    root.remove()
  }
})

test('returns defaults in app.runWithContext without a provider', () => {
  const app = createApp(Reader)
  const config = app.runWithContext(() => useTablerVue())
  expect(config.locale.value).toEqual({
    close: 'Close',
    cancel: 'Cancel',
    pagination: 'Pagination',
    previous: 'Previous',
    next: 'Next',
    pageLabel: 'Page {page}',
    rowsPerPage: 'Rows per page',
    showing: 'Showing {from} to {to} of {total}',
    noResults: 'No results',
    loading: 'Loading',
    retry: 'Retry',
    loadFailed: 'Something went wrong.',
    addFilter: 'Add filter',
    clearFilters: 'Clear all',
    removeFilter: 'Remove filter: {label}',
    filterField: 'Field',
    filterCondition: 'Condition',
    filterValue: 'Value',
    filterAnd: 'and',
    applyFilter: 'Apply',
    filterOpContains: 'contains',
    filterOpEq: 'is',
    filterOpNeq: 'is not',
    filterOpGt: 'greater than',
    filterOpLt: 'less than',
    filterOpAfter: 'after',
    filterOpBefore: 'before',
    filterOpBetween: 'between',
    filterOpPresent: 'is set',
    filterOpAbsent: 'is not set',
    breadcrumb: 'Breadcrumb',
    progressSteps: '{value} of {total} steps',
    signal: 'Signal {level} of {bars}',
    starRating: '{value} out of {max}',
    avatarOverflow: '{count} more',
    remove: 'Remove',
    removeTag: 'Remove {label}',
    progress: 'Progress',
    carousel: 'Carousel',
    slideLabel: '{index} of {total}',
    showSlide: 'Show slide {index}',
    pauseSlides: 'Stop slide rotation',
    playSlides: 'Start slide rotation',
    notifications: 'Notifications',
    more: 'More',
    copy: 'Copy',
    copied: 'Copied',
    passwordStrength: 'Password strength',
    strengthWeak: 'Weak',
    strengthFair: 'Fair',
    strengthGood: 'Good',
    strengthStrong: 'Strong',
    sortableMoved: 'Moved to position {position} of {total}',
    skipToContent: 'Skip to main content',
    navbar: 'Main',
    navbarToggle: 'Toggle navigation',
    sidebar: 'Sidebar',
  })
  expect(config.dir.value).toBe('ltr')
})
