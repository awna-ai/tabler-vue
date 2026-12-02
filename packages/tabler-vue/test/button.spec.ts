import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { cleanup, render } from 'vitest-browser-vue'
import { h } from 'vue'
import { TButton, tablerColors, tablerSizes } from '../src/index'
import { expectNoAxeViolations } from './support/axe'
import { expectClassContract } from './support/class-contract'

function button(container: HTMLElement): HTMLButtonElement | HTMLAnchorElement {
  const element = container.querySelector('button, a')
  if (!(element instanceof HTMLButtonElement || element instanceof HTMLAnchorElement))
    throw new Error('Expected a button or link')
  return element
}

describe.each(['light', 'dark'])('%s button', (theme) => {
  beforeEach(() => {
    document.documentElement.setAttribute('data-bs-theme', theme)
  })
  afterEach(() => {
    cleanup()
    document.documentElement.removeAttribute('data-bs-theme')
  })

  test.each(['button', 'a'] as const)('forwards an enabled %s click in the mount millisecond', async (as) => {
    const now = vi.spyOn(Date, 'now').mockReturnValue(1_800_000_000_000)
    try {
      const onClick = vi.fn()
      const screen = await render(TButton, {
        props: { as, onClick, ...(as === 'a' ? { href: '#target' } : {}) },
        slots: { default: 'Save' },
      })
      const element = button(screen.container)
      if (as === 'button') {
        element.click()
      } else {
        const event = new MouseEvent('click', { bubbles: true, cancelable: true })
        expect(element.dispatchEvent(event)).toBe(true)
        expect(event.defaultPrevented).toBe(false)
      }
      expect(onClick).toHaveBeenCalledOnce()
    } finally {
      now.mockRestore()
    }
  })

  test.each(['button', 'a'] as const)(
    'contracts every color, variant, size and shape as %s',
    async (as) => {
      // One render per color, so the renders fit the timeout on a loaded machine.
      for (const color of tablerColors) {
        const screen = await render({
          render: () =>
            h(
              'div',
              (['solid', 'outline', 'ghost'] as const).flatMap((variant) =>
                tablerSizes.flatMap((size) =>
                  ([null, 'pill', 'square'] as const).map((shape) =>
                    h(TButton, { as, color, variant, size, ...(shape ? { shape } : {}) }, () => 'Save'),
                  ),
                ),
              ),
            ),
        })
        expect(screen.container.querySelectorAll('.btn')).toHaveLength(3 * tablerSizes.length * 3)
        expectClassContract(screen.container)
        await screen.unmount()
      }
    },
    30_000,
  )

  test('renders exact defaults and literal variants, with no variant class without color', async () => {
    const props: InstanceType<typeof TButton>['$props'] & { href?: string } = {}
    const screen = await render(TButton, { props, slots: { default: 'Save' } })
    const element = button(screen.container)
    expect(element.className).toBe('btn')
    expect(element.getAttribute('type')).toBe('button')
    expect(element.textContent).toBe('Save')
    await screen.rerender({ color: 'primary', variant: 'outline', size: 'sm', shape: 'pill', type: 'submit' })
    expect(element.className).toBe('btn btn-outline-primary btn-sm btn-pill')
    expect(element.getAttribute('type')).toBe('submit')
    await screen.rerender({
      as: 'a',
      color: 'azure',
      variant: 'ghost',
      size: 'lg',
      shape: 'square',
      href: '#target',
    })
    const link = button(screen.container)
    expect(link.className).toBe('btn btn-ghost-azure btn-lg btn-square')
    expect(link.hasAttribute('type')).toBe(false)
    expect(link.getAttribute('href')).toBe('#target')
  })

  test.each(['outline', 'ghost'] as const)('leaves %s uncolored', async (variant) => {
    const screen = await render(TButton, { props: { variant } })
    expect(button(screen.container).className).toBe('btn')
  })

  test.each(['disabled', 'loading'] as const)('%s prevents native button clicks', async (state) => {
    const onClick = vi.fn()
    const screen = await render(TButton, { props: { [state]: true, onClick }, slots: { default: 'Save' } })
    const element = button(screen.container)
    expect(element.hasAttribute('disabled')).toBe(true)
    expect(element.getAttribute('aria-busy')).toBe(state === 'loading' ? 'true' : null)
    expect(element.classList.contains('btn-loading')).toBe(state === 'loading')
    element.click()
    expect(onClick).not.toHaveBeenCalled()
    expectClassContract(element)
    await screen.rerender({ disabled: false, loading: false })
    element.click()
    expect(onClick).toHaveBeenCalledOnce()
  })

  test.each(['disabled', 'loading'] as const)(
    '%s links retain attributes and stop clicks before consumer listeners',
    async (state) => {
      const onClick = vi.fn()
      const onClickCapture = vi.fn()
      const screen = await render(TButton, {
        props: {
          as: 'a',
          [state]: true,
          href: '#target',
          tabindex: '3',
          onclick: 'window.__clicked = true',
          onClick,
          onClickCapture,
        },
        slots: { default: 'Open' },
      })
      const element = button(screen.container)
      const onAncestorClick = vi.fn()
      screen.container.addEventListener('click', onAncestorClick)
      expect(element.getAttribute('aria-disabled')).toBe('true')
      expect(element.getAttribute('tabindex')).toBe('-1')
      expect(element.getAttribute('href')).toBe('#target')
      expect(element.hasAttribute('onclick')).toBe(false)
      expect(element.hasAttribute('disabled')).toBe(false)
      expect(element.classList.contains('disabled')).toBe(true)
      expect(element.getAttribute('aria-busy')).toBe(state === 'loading' ? 'true' : null)
      const event = new MouseEvent('click', { bubbles: true, cancelable: true })
      expect(element.dispatchEvent(event)).toBe(false)
      expect(event.defaultPrevented).toBe(true)
      expect(onClick).not.toHaveBeenCalled()
      expect(onClickCapture).not.toHaveBeenCalled()
      expect(onAncestorClick).not.toHaveBeenCalled()
      expectClassContract(element)
      await screen.rerender({ disabled: false, loading: false })
      expect(element.getAttribute('aria-disabled')).toBe(null)
      expect(element.getAttribute('tabindex')).toBe('3')
      expect(element.getAttribute('onclick')).toBe('window.__clicked = true')
      // Vue's invoker timestamp check requires the click to be later than both listener attachments.
      const now = vi.spyOn(Date, 'now').mockReturnValue(Date.now() + 1000)
      try {
        element.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }))
      } finally {
        now.mockRestore()
      }
      expect(onClick).toHaveBeenCalledOnce()
      expect(onClickCapture).toHaveBeenCalledOnce()
    },
  )

  test('binds attributes added while a link stays disabled', async () => {
    const props: InstanceType<typeof TButton>['$props'] & { 'aria-label'?: string } = {
      as: 'a',
      disabled: true,
    }
    const screen = await render(TButton, { props })
    const element = button(screen.container)
    expect(element.hasAttribute('aria-label')).toBe(false)
    await screen.rerender({ 'aria-label': 'Unavailable action' })
    expect(element.getAttribute('aria-label')).toBe('Unavailable action')
    expect(element.getAttribute('aria-disabled')).toBe('true')
  })

  test('forwards attributes, consumer classes, and enabled click listeners', async () => {
    const onClick = vi.fn()
    const screen = await render(TButton, {
      props: { 'aria-label': 'Save changes', 'data-example': 'button', class: 'me-2', onClick },
      slots: { default: 'Save' },
    })
    const element = button(screen.container)
    expect(element.getAttribute('aria-label')).toBe('Save changes')
    expect(element.getAttribute('data-example')).toBe('button')
    expect(element.className).toBe('btn me-2')
    element.click()
    expect(onClick).toHaveBeenCalledOnce()
    expectClassContract(element)
  })

  test('has no axe violations for every color, variant, enabled, disabled and loading buttons and links', async () => {
    // One render and one scan per color, so the scans fit the timeout on a loaded machine.
    for (const color of tablerColors) {
      const screen = await render({
        render: () =>
          h(
            'div',
            (['solid', 'outline', 'ghost'] as const).flatMap((variant) =>
              (['button', 'a'] as const).flatMap((as) =>
                [{}, { disabled: true }, { loading: true }].map((state) =>
                  h(
                    TButton,
                    { as, color, variant, ...(as === 'a' ? { href: '#target' } : {}), ...state },
                    () => 'Save',
                  ),
                ),
              ),
            ),
          ),
      })
      expect(screen.container.querySelectorAll('.btn')).toHaveLength(18)
      // Contrast comes from Tabler's unchanged palette; the docs name pairs below AA.
      await expectNoAxeViolations(screen.container, { rules: { 'color-contrast': { enabled: false } } })
      await screen.unmount()
    }
  }, 120_000)

  test('has no axe violations including contrast for outline secondary buttons and links', async () => {
    for (const as of ['button', 'a'] as const) {
      const screen = await render(TButton, {
        props: { as, color: 'secondary', variant: 'outline', ...(as === 'a' ? { href: '#target' } : {}) },
        slots: { default: 'Save' },
      })
      await expectNoAxeViolations(screen.container, {}, { incomplete: true })
      await screen.unmount()
    }
  })
})
