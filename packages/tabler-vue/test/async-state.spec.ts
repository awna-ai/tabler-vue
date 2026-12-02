import { userEvent } from 'vitest/browser'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { cleanup, render } from 'vitest-browser-vue'
import { h, nextTick, ref } from 'vue'
import { TAsyncState, TConfigProvider, type AsyncState } from '../src/index'
import { expectNoAxeViolations } from './support/axe'
import { expectClassContract } from './support/class-contract'

const content = () => h('p', 'Existing content')

describe.each(['light', 'dark'])('%s async state', (theme) => {
  beforeEach(() => {
    document.documentElement.setAttribute('data-bs-theme', theme)
  })
  afterEach(() => {
    cleanup()
    document.documentElement.removeAttribute('data-bs-theme')
  })

  test('loading hides content, announces status and clears busy on ready', async () => {
    const state = ref<AsyncState>('loading')
    const screen = await render({
      render: () => h(TAsyncState, { state: state.value, keepContent: true }, content),
    })
    const root = screen.container.firstElementChild
    if (!root) throw new Error('Missing async state root')
    expect(root.tagName).toBe('DIV')
    expect(root.hasAttribute('class')).toBe(false)
    expect(root.getAttribute('aria-busy')).toBe('true')
    expect(root.querySelector('.placeholder-glow')?.getAttribute('aria-hidden')).toBe('true')
    expect([...root.querySelectorAll('.placeholder')].map((line) => line.className)).toEqual([
      'placeholder col-12',
      'placeholder col-9',
      'placeholder col-6',
    ])
    expect(root.querySelector('[role="status"]')?.textContent).toBe('Loading')
    expect(root.querySelector('[role="status"]')?.className).toBe('visually-hidden')
    expect(root.textContent).not.toContain('Existing content')
    state.value = 'ready'
    await nextTick()
    expect(root.hasAttribute('aria-busy')).toBe(false)
    expect(root.textContent).toBe('Existing content')
    expect(root.querySelector('.placeholder-glow')).toBeNull()
  })

  test('a loading slot replaces the entire fallback', async () => {
    const screen = await render(TAsyncState, {
      props: { state: 'loading' },
      slots: { loading: () => h('p', 'Wait'), default: content },
    })
    expect(screen.container.textContent).toBe('Wait')
    expect(screen.container.querySelector('.placeholder-glow')).toBeNull()
    expect(screen.container.querySelector('[role="status"]')).toBeNull()
  })

  test('empty defaults omit optional blocks and keepContent does not show content', async () => {
    const screen = await render(TAsyncState, {
      props: { state: 'empty', keepContent: true },
      slots: { default: content },
    })
    expect(screen.container.querySelector('.empty-title')?.textContent).toBe('No results')
    expect(screen.container.querySelector('.empty-subtitle')).toBeNull()
    expect(screen.container.querySelector('.empty-img')).toBeNull()
    expect(screen.container.querySelector('.empty-action')).toBeNull()
    expect(screen.container.textContent).not.toContain('Existing content')
  })

  test('empty props and optional slots use the Tabler block', async () => {
    const screen = await render(TAsyncState, {
      props: { state: 'empty', emptyTitle: 'No drafts', emptyText: 'Create a draft to begin.' },
      slots: {
        illustration: () => h('span', 'Illustration'),
        'empty-action': () => h('button', { type: 'button' }, 'Create'),
      },
    })
    expect(screen.container.querySelector('.empty-title')?.textContent).toBe('No drafts')
    expect(screen.container.querySelector('.empty-subtitle.text-secondary')?.textContent).toBe(
      'Create a draft to begin.',
    )
    expect(screen.container.querySelector('.empty-img > span')?.textContent).toBe('Illustration')
    expect(screen.container.querySelector('.empty-action > button')?.textContent).toBe('Create')
    expectClassContract(screen.container)
  })

  test('a custom empty slot replaces the block', async () => {
    const screen = await render(TAsyncState, {
      props: { state: 'empty' },
      slots: { empty: () => h('p', 'Nothing here') },
    })
    expect(screen.container.textContent).toBe('Nothing here')
    expect(screen.container.querySelector('.empty')).toBeNull()
  })

  test('error is text, replaces content and clicking Retry emits once', async () => {
    const retry = vi.fn()
    const screen = await render(TAsyncState, {
      props: { state: 'error', error: '<b>bold</b>', onRetry: retry },
      slots: { default: content },
    })
    expect(screen.container.querySelector('[role="alert"]')?.textContent).toContain('<b>bold</b>')
    expect(screen.container.querySelector('b')).toBeNull()
    expect(screen.container.textContent).not.toContain('Existing content')
    const button = screen.getByRole('button', { name: 'Retry', exact: true })
    expect(button.element().getAttribute('type')).toBe('button')
    await button.click()
    expect(retry).toHaveBeenCalledExactlyOnceWith()
  })

  test('Tab reaches Retry and Enter and Space each emit once', async () => {
    const retry = vi.fn()
    const screen = await render({
      render: () =>
        h('div', [
          h('button', { type: 'button' }, 'Before'),
          h(TAsyncState, { state: 'error', onRetry: retry }),
        ]),
    })
    screen.getByRole('button', { name: 'Before' }).element().focus()
    await userEvent.tab()
    await expect.element(screen.getByRole('button', { name: 'Retry' })).toHaveFocus()
    await userEvent.keyboard('{Enter}')
    expect(retry).toHaveBeenCalledTimes(1)
    await userEvent.keyboard(' ')
    expect(retry).toHaveBeenCalledTimes(2)
  })

  test('retrying keeps focus, shows a hidden spinner and blocks clicks and keys', async () => {
    const retrying = ref(false)
    const retry = vi.fn()
    const screen = await render({
      render: () => h(TAsyncState, { state: 'error', retrying: retrying.value, onRetry: retry }),
    })
    const button = screen.getByRole('button', { name: 'Retry' })
    button.element().focus()
    retrying.value = true
    await nextTick()
    await expect.element(button).toHaveFocus()
    await expect.element(button).toHaveAttribute('aria-disabled', 'true')
    expect(button.element().hasAttribute('disabled')).toBe(false)
    expect(
      button.element().querySelector('.spinner-border.spinner-border-sm')?.getAttribute('aria-hidden'),
    ).toBe('true')
    // A native DOM click still reaches an aria-disabled button's handler.
    const nativeButton = button.element()
    if (!(nativeButton instanceof HTMLButtonElement)) throw new Error('Missing retry button')
    nativeButton.click()
    await userEvent.keyboard('{Enter}')
    await userEvent.keyboard(' ')
    expect(retry).not.toHaveBeenCalled()
    await expect.element(button).toHaveFocus()
    expectClassContract(screen.container)
    retrying.value = false
    await nextTick()
    expect(button.element().hasAttribute('aria-disabled')).toBe(false)
    expect(button.element().querySelector('.spinner-border')).toBeNull()
    await button.click()
    expect(retry).toHaveBeenCalledTimes(1)
  })

  test('keepContent places the default alert above content', async () => {
    const screen = await render(TAsyncState, {
      props: { state: 'error', keepContent: true },
      slots: { default: content },
    })
    const root = screen.container.firstElementChild
    if (!root) throw new Error('Missing async state root')
    expect(root.children).toHaveLength(2)
    expect(root.children[0]?.getAttribute('role')).toBe('alert')
    expect(root.children[0]?.textContent).toContain('Something went wrong.')
    expect(root.children[1]?.textContent).toBe('Existing content')
  })

  test('the scoped error slot receives the message, retrying and guarded retry', async () => {
    const retrying = ref(false)
    const retry = vi.fn()
    const screen = await render({
      render: () =>
        h(
          TAsyncState,
          {
            state: 'error',
            error: 'Unavailable',
            retrying: retrying.value,
            keepContent: true,
            onRetry: retry,
          },
          {
            default: content,
            error: ({
              error,
              retry: requestRetry,
              retrying: busy,
            }: {
              error: string
              retry: () => void
              retrying: boolean
            }) => h('button', { type: 'button', onClick: requestRetry }, `${error}|${String(busy)}`),
          },
        ),
    })
    expect(screen.container.querySelector('[role="alert"]')).toBeNull()
    await screen.getByRole('button', { name: 'Unavailable|false' }).click()
    expect(retry).toHaveBeenCalledTimes(1)
    retrying.value = true
    await nextTick()
    await screen.getByRole('button', { name: 'Unavailable|true' }).click()
    expect(retry).toHaveBeenCalledTimes(1)
    expect(screen.container.textContent).toContain('Existing content')
  })

  test('locale strings react through the provider', async () => {
    const state = ref<AsyncState>('loading')
    const locale = ref({
      loading: 'Waiting',
      noResults: 'No matches',
      retry: 'Try again',
      loadFailed: 'Could not load.',
    })
    const screen = await render({
      render: () =>
        h(TConfigProvider, { locale: locale.value }, () => h(TAsyncState, { state: state.value })),
    })
    expect(screen.container.querySelector('[role="status"]')?.textContent).toBe('Waiting')
    state.value = 'empty'
    await nextTick()
    expect(screen.container.querySelector('.empty-title')?.textContent).toBe('No matches')
    state.value = 'error'
    await nextTick()
    expect(screen.container.querySelector('[role="alert"]')?.textContent).toContain('Could not load.')
    await expect.element(screen.getByRole('button', { name: 'Try again' })).toBeVisible()
    locale.value = { ...locale.value, retry: 'Again' }
    await nextTick()
    await expect.element(screen.getByRole('button', { name: 'Again' })).toBeVisible()
  })

  test.each(['loading', 'empty', 'error', 'ready'] as const)('%s axe and class contract', async (state) => {
    // A landmark keeps the fixture valid without disabling the region rule.
    const screen = await render({ render: () => h('main', [h(TAsyncState, { state }, content)]) })
    expectClassContract(screen.container)
    // Upstream Tabler's palette is outside this behaviour sweep; theme work owns contrast.
    await expectNoAxeViolations(screen.container, { rules: { 'color-contrast': { enabled: false } } })
  })

  test('ready content passes every axe rule including contrast', async () => {
    const screen = await render({ render: () => h('main', [h(TAsyncState, { state: 'ready' }, content)]) })
    await expectNoAxeViolations(screen.container, {}, { incomplete: true })
  })
})
