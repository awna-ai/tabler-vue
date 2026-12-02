import { afterEach, beforeEach, describe, expect, test } from 'vitest'
import { cleanup, render } from 'vitest-browser-vue'
import { h } from 'vue'
import { TEmpty, TButton, TConfigProvider } from '../src/index'
import { expectNoAxeViolations } from './support/axe'
import { expectClassContract } from './support/class-contract'

function element(root: Element, selector: string): HTMLElement {
  const found = root.querySelector<HTMLElement>(selector)
  if (!found) throw new Error(`Missing ${selector}`)
  return found
}

describe.each(['light', 'dark'])('%s empty', (theme) => {
  beforeEach(() => {
    document.documentElement.setAttribute('data-bs-theme', theme)
  })
  afterEach(() => {
    cleanup()
    document.documentElement.removeAttribute('data-bs-theme')
  })

  test('default title, trimmed text, slot priority and locale (19)', async () => {
    const props: InstanceType<typeof TEmpty>['$props'] = {}
    const screen = await render(TEmpty, { props })
    const root = element(screen.container, 'div.empty')
    expect(root.children).toHaveLength(1)
    expect(element(root, 'p.empty-title').textContent).toBe('No results')
    expect(getComputedStyle(root).display).toBe('flex')
    expect(getComputedStyle(root).flexDirection).toBe('column')
    await screen.rerender({ title: '  No projects yet  ' })
    expect(element(root, '.empty-title').textContent).toBe('No projects yet')
    await screen.rerender({ title: '  ' })
    expect(element(root, '.empty-title').textContent).toBe('No results')
    const slotted = await render(TEmpty, {
      props: { title: 'Ignored' },
      slots: { title: () => 'No projects yet' },
    })
    expect(element(slotted.container, '.empty-title').textContent).toBe('No projects yet')
    const configured = await render(TConfigProvider, {
      props: { locale: { noResults: 'Nothing here' } },
      slots: { default: () => h(TEmpty) },
    })
    expect(element(configured.container, '.empty-title').textContent).toBe('Nothing here')
  })

  test('optional text, decorative icon, illustration and action ordering (20)', async () => {
    const props: InstanceType<typeof TEmpty>['$props'] = {
      header: ' 404 ',
      subtitle: '  Create a project  ',
      bordered: true,
    }
    const screen = await render(TEmpty, {
      props,
      slots: {
        icon: () => h('svg', { viewBox: '0 0 24 24' }, [h('circle', { cx: 12, cy: 12, r: 6 })]),
        illustration: () =>
          h('svg', { role: 'img', 'aria-label': 'Empty folder', viewBox: '0 0 24 24' }, [
            h('circle', { cx: 12, cy: 12, r: 6 }),
          ]),
        action: () => h(TButton, null, () => 'Create project'),
      },
    })
    const root = element(screen.container, '.empty.empty-bordered')
    expect([...root.children].map((el) => el.className)).toEqual([
      'empty-header',
      'empty-icon',
      'empty-img',
      'empty-title',
      'empty-subtitle text-secondary',
      'empty-action',
    ])
    expect(element(root, '.empty-header').textContent).toBe('404')
    expect(element(root, 'p.empty-subtitle').textContent).toBe('Create a project')
    expect(element(root, '.empty-icon').getAttribute('aria-hidden')).toBe('true')
    expect(element(root, '.empty-img').hasAttribute('aria-hidden')).toBe(false)
    expect(element(root, '.empty-img svg').getAttribute('aria-label')).toBe('Empty folder')
    expect(getComputedStyle(root).borderTopWidth).toBe('1px')
    await screen.rerender({ subtitle: ' ', header: ' ' })
    expect(root.querySelector('.empty-subtitle, .empty-header')).toBeNull()
    const slotted = await render(TEmpty, {
      props: { header: 'Ignored', subtitle: 'Ignored' },
      slots: { header: () => '404', subtitle: () => 'Create a project' },
    })
    expect(element(slotted.container, '.empty-header').textContent).toBe('404')
    expect(element(slotted.container, '.empty-subtitle').textContent).toBe('Create a project')
  })

  test('axe with contrast and class contract for full and illustrated blocks (21)', async () => {
    const screen = await render({
      render: () =>
        h('main', [
          h(
            TEmpty,
            { header: '404', title: 'No projects yet', subtitle: 'Create a project' },
            {
              icon: () => h('svg', { viewBox: '0 0 24 24' }, [h('circle', { cx: 12, cy: 12, r: 6 })]),
              action: () => h(TButton, null, () => 'Create project'),
            },
          ),
          h(
            TEmpty,
            { bordered: true },
            {
              illustration: () =>
                h(
                  'svg',
                  { role: 'img', 'aria-label': 'Empty folder', viewBox: '0 0 24 24', width: 24, height: 24 },
                  [h('circle', { cx: 12, cy: 12, r: 6 })],
                ),
            },
          ),
        ]),
    })
    expectClassContract(screen.container)
    await expectNoAxeViolations(screen.container, {}, { incomplete: true })
  })
})
