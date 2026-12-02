import { afterEach, beforeEach, describe, expect, test } from 'vitest'
import { cleanup, render } from 'vitest-browser-vue'
import { TBadge, tablerColors, tablerSizes } from '../src/index'
import { expectNoAxeViolations } from './support/axe'
import { expectClassContract } from './support/class-contract'

function badge(container: HTMLElement): HTMLSpanElement {
  const element = container.querySelector('span')
  if (!element) throw new Error('Expected a badge')
  return element
}

describe.each(['light', 'dark'])('%s badge', (theme) => {
  beforeEach(() => {
    document.documentElement.setAttribute('data-bs-theme', theme)
  })
  afterEach(() => {
    cleanup()
    document.documentElement.removeAttribute('data-bs-theme')
  })

  test('contracts every color, variant, size and shape', async () => {
    for (const color of tablerColors) {
      for (const variant of ['solid', 'light', 'outline'] as const) {
        for (const size of tablerSizes) {
          for (const shape of [null, 'pill'] as const) {
            const screen = await render(TBadge, {
              props: { color, variant, size, ...(shape ? { shape } : {}) },
              slots: { default: 'Ready' },
            })
            expectClassContract(badge(screen.container))
            await screen.unmount()
          }
        }
      }
    }
  }, 30_000)

  test('renders exact defaults, variants and forwarded attributes', async () => {
    const props: InstanceType<typeof TBadge>['$props'] & { 'aria-label': string; 'data-example': string } = {
      'aria-label': 'Status',
      'data-example': 'badge',
    }
    const screen = await render(TBadge, { props, slots: { default: 'Ready' } })
    const element = badge(screen.container)
    expect(element.className).toBe('badge')
    expect(element.textContent).toBe('Ready')
    expect(element.getAttribute('aria-label')).toBe('Status')
    expect(element.getAttribute('data-example')).toBe('badge')
    await screen.rerender({ color: 'primary', size: 'sm', shape: 'pill' })
    expect(element.className).toBe('badge bg-primary text-primary-fg badge-sm badge-pill')
    await screen.rerender({ variant: 'light', size: 'lg' })
    expect(element.className).toBe('badge bg-primary-lt badge-lg badge-pill')
    await screen.rerender({ variant: 'outline' })
    expect(element.className).toBe('badge badge-outline text-primary badge-lg badge-pill')
  })

  test.each(['solid', 'light', 'outline'] as const)('renders %s without color', async (variant) => {
    const screen = await render(TBadge, { props: { variant } })
    expect(badge(screen.container).className).toBe(variant === 'outline' ? 'badge badge-outline' : 'badge')
    expectClassContract(badge(screen.container))
  })

  test.each(['solid', 'light', 'outline'] as const)(
    'has no axe violations for %s',
    async (variant) => {
      for (const color of tablerColors) {
        const screen = await render(TBadge, { props: { color, variant }, slots: { default: 'Ready' } })
        // Contrast comes from Tabler's unchanged palette; the docs name pairs below AA.
        await expectNoAxeViolations(screen.container, { rules: { 'color-contrast': { enabled: false } } })
        await screen.unmount()
      }
    },
    30_000,
  )

  test('has no axe violations including contrast for solid primary', async () => {
    const screen = await render(TBadge, {
      props: { color: 'primary', variant: 'solid' },
      slots: { default: 'Ready' },
    })
    await expectNoAxeViolations(screen.container, {}, { incomplete: true })
    await screen.unmount()
  })
})
