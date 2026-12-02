import axe from 'axe-core'
import { afterEach, beforeEach, describe, expect, test } from 'vitest'
import { render, cleanup } from 'vitest-browser-vue'
import { TBadge, TButton, tablerColors } from '../../src/index'
import { expectNoAxeViolations } from './axe'
import { compositeColor, contrastRatio, resolveColor, srgb } from './contrast'

function button(container: HTMLElement): HTMLButtonElement | HTMLAnchorElement {
  const element = container.querySelector('button, a')
  if (!(element instanceof HTMLButtonElement || element instanceof HTMLAnchorElement))
    throw new Error('Expected a button or link')
  return element
}

function checkSolid(element: HTMLElement): void {
  const style = getComputedStyle(element)
  const foreground = style.color
  const computedBackground = style.backgroundColor
  const background =
    srgb(computedBackground)[3] === 1 ? computedBackground : resolveColor(element, 'var(--tblr-btn-bg)')
  const hover = resolveColor(element, 'var(--tblr-btn-hover-bg)')
  const gradient = resolveColor(element, `color-mix(in srgb, white 12%, ${background})`)
  for (const fill of [background, hover, gradient]) {
    expect(contrastRatio(foreground, fill), `${foreground} on ${fill}`).toBeGreaterThanOrEqual(4.5)
  }
}

export function defineContrastSuite(label: string): void {
  describe(label, () => {
    afterEach(() => {
      cleanup()
      document.documentElement.classList.remove('tv-contrast-aa')
      document.documentElement.removeAttribute('data-bs-theme')
    })

    describe.each(['light', 'dark'])('%s contrast', (theme) => {
      beforeEach(() => {
        document.documentElement.setAttribute('data-bs-theme', theme)
      })

      test('leaves the palette unchanged without the opt-in class', async () => {
        const properties = ['--tblr-success', '--tblr-success-fg', '--tblr-primary']
        const values = () =>
          properties.map((name) => getComputedStyle(document.documentElement).getPropertyValue(name))
        const original = values()
        document.documentElement.classList.add('tv-contrast-aa')
        expect(values()).not.toEqual(original)
        document.documentElement.classList.remove('tv-contrast-aa')
        expect(values()).toEqual(original)
        if (theme === 'light') {
          const screen = await render(TBadge, {
            props: { color: 'success', variant: 'outline' },
            slots: { default: 'Ready' },
          })
          const { violations } = await axe.run(screen.container)
          expect(violations.map(({ id }) => id)).toContain('color-contrast')
          await screen.unmount()
        }
      })

      describe.each(['body', 'card'])('on %s', (surface) => {
        describe.each(['html', 'container'])('with the class on %s', (scope) => {
          let wrapper: HTMLDivElement
          let host: HTMLDivElement
          beforeEach(() => {
            wrapper = document.createElement('div')
            host = wrapper
            if (surface === 'card') {
              host = document.createElement('div')
              host.classList.add('card')
              wrapper.classList.add('card-body')
              host.append(wrapper)
            }
            document.body.append(host)
            if (scope === 'html') document.documentElement.classList.add('tv-contrast-aa')
            else wrapper.classList.add('tv-contrast-aa')
          })
          afterEach(() => {
            cleanup()
            host.remove()
            document.documentElement.classList.remove('tv-contrast-aa')
          })

          test.each(['solid', 'light', 'outline'] as const)(
            'has complete badge contrast for %s in every color',
            async (variant) => {
              for (const color of tablerColors) {
                const screen = await render(TBadge, {
                  container: wrapper,
                  props: { color, variant },
                  slots: { default: 'Ready' },
                })
                await expectNoAxeViolations(screen.container, {}, { incomplete: true })
                await screen.unmount()
              }
            },
            60_000,
          )

          test.each(['button', 'a'] as const)(
            'has complete outline and ghost contrast as %s in every color',
            async (as) => {
              for (const color of tablerColors) {
                for (const variant of ['outline', 'ghost'] as const) {
                  const screen = await render(TButton, {
                    container: wrapper,
                    props: { color, variant, as, ...(as === 'a' ? { href: '#target' } : {}) },
                    slots: { default: 'Save' },
                  })
                  await expectNoAxeViolations(screen.container, {}, { incomplete: true })
                  await screen.unmount()
                }
              }
            },
            60_000,
          )

          test.each(['disabled', 'loading'] as const)(
            'has no axe violations when %s',
            async (state) => {
              for (const color of tablerColors) {
                for (const variant of ['solid', 'outline', 'ghost'] as const) {
                  for (const as of ['button', 'a'] as const) {
                    const screen = await render(TButton, {
                      container: wrapper,
                      props: {
                        color,
                        variant,
                        as,
                        [state]: true,
                        ...(as === 'a' ? { href: '#target' } : {}),
                      },
                      slots: { default: 'Save' },
                    })
                    await expectNoAxeViolations(screen.container)
                    await screen.unmount()
                  }
                }
              }
            },
            120_000,
          )

          test.each(['button', 'a'] as const)(
            'contrasts solid fills, hover fills and gradients as %s in every color',
            async (as) => {
              for (const color of tablerColors) {
                const screen = await render(TButton, {
                  container: wrapper,
                  props: { color, as, ...(as === 'a' ? { href: '#target' } : {}) },
                  slots: { default: 'Save' },
                })
                await expectNoAxeViolations(screen.container)
                const element = button(screen.container)
                checkSolid(element)
                await screen.unmount()
              }
            },
            60_000,
          )
          test('contrasts an uncolored active button', async () => {
            const screen = await render(TButton, { container: wrapper, slots: { default: 'Save' } })
            const element = button(screen.container)
            element.classList.add('active')
            // Finish Tabler's transition before sampling the active colors.
            for (const animation of element.getAnimations()) animation.finish()
            const style = getComputedStyle(element)
            const surfaceColor = resolveColor(
              wrapper,
              surface === 'card' ? 'var(--tblr-bg-surface)' : 'var(--tblr-body-bg)',
            )
            expect(
              contrastRatio(style.color, compositeColor(style.backgroundColor, surfaceColor)),
            ).toBeGreaterThanOrEqual(4.5)
            await screen.unmount()
          })
        })
      })
    })

    test.each(['on-light', 'inside-light', 'nested-dark', 'nested-light'] as const)(
      'follows the region color scheme: %s',
      async (scope) => {
        const root = document.documentElement
        root.setAttribute('data-bs-theme', scope === 'nested-dark' ? 'light' : 'dark')
        const region = document.createElement('div')
        region.setAttribute('data-bs-theme', scope === 'nested-dark' ? 'dark' : 'light')
        region.style.backgroundColor = 'var(--tblr-bg-surface)'
        const container = document.createElement('div')
        region.append(container)
        if (scope === 'on-light') region.classList.add('tv-contrast-aa')
        else if (scope === 'inside-light') container.classList.add('tv-contrast-aa')
        else root.classList.add('tv-contrast-aa')
        document.body.append(region)
        try {
          const outline = await render(TButton, {
            container,
            props: { color: 'primary', variant: 'outline' },
            slots: { default: 'Save' },
          })
          await expectNoAxeViolations(outline.container, {}, { incomplete: true })
          await outline.unmount()
          for (const color of ['secondary', 'muted'] as const) {
            const solid = await render(TButton, { container, props: { color }, slots: { default: 'Save' } })
            await expectNoAxeViolations(solid.container)
            checkSolid(button(solid.container))
            await solid.unmount()
          }
          for (const props of [
            { color: 'dark', variant: 'outline' },
            { color: 'success', variant: 'light' },
            { color: 'light', variant: 'outline' },
            { color: 'secondary', variant: 'light' },
          ] as const) {
            const badge = await render(TBadge, {
              container,
              props: { color: props.color, variant: props.variant },
              slots: { default: 'Ready' },
            })
            await expectNoAxeViolations(badge.container, {}, { incomplete: true })
            await badge.unmount()
          }
        } finally {
          cleanup()
          region.remove()
        }
      },
      60_000,
    )
  })
}
