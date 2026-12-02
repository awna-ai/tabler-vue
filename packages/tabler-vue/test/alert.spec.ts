import { afterEach, beforeEach, describe, expect, test } from 'vitest'
import { cleanup, render } from 'vitest-browser-vue'
import { h, nextTick, ref } from 'vue'
import { userEvent } from 'vitest/browser'
import { TAlert, TConfigProvider, tablerColors, type TablerColor, type HeadingLevel } from '../src/index'
import { expectNoAxeViolations } from './support/axe'
import { expectClassContract } from './support/class-contract'

function element(root: Element, selector: string): HTMLElement {
  const found = root.querySelector<HTMLElement>(selector)
  if (!found) throw new Error(`Missing ${selector}`)
  return found
}

describe.each(['light', 'dark'])('%s alert', (theme) => {
  beforeEach(() => {
    document.documentElement.setAttribute('data-bs-theme', theme)
  })
  afterEach(() => {
    cleanup()
    document.documentElement.removeAttribute('data-bs-theme')
  })

  test('plain messages, colour maps and native attributes (1)', async () => {
    const props: InstanceType<typeof TAlert>['$props'] = {}
    const screen = await render(TAlert, { props, slots: { default: () => 'Saved' } })
    const root = element(screen.container, 'div.alert')
    expect(root.textContent).toBe('Saved')
    expect(root.className).toBe('alert')
    expect(root.hasAttribute('role')).toBe(false)
    expect(root.querySelector('h4, .alert-description, button')).toBeNull()
    const background = getComputedStyle(root).backgroundColor
    await screen.rerender({ color: 'success' })
    expect(root.className).toBe('alert alert-success')
    expect(getComputedStyle(root).backgroundColor).not.toBe(background)
    for (const color of tablerColors) {
      await screen.rerender({ color })
      expect(root.className).toBe(`alert alert-${color}`)
      expectClassContract(root)
    }
    await screen.rerender({ color: 'toString' as TablerColor })
    expect(root.className).toBe('alert')
    // Vue ignores inherited functions as classes; an inherited string also pins the guard.
    Object.defineProperty(Object.prototype, 'inheritedAlertColor', {
      value: 'alert-danger',
      configurable: true,
    })
    try {
      await screen.rerender({ color: 'inheritedAlertColor' as TablerColor })
      expect(root.className).toBe('alert')
    } finally {
      Reflect.deleteProperty(Object.prototype, 'inheritedAlertColor')
    }
    const attributed = await render(TAlert, { attrs: { role: 'alert', id: 'saved' } })
    expect(element(attributed.container, '#saved.alert').getAttribute('role')).toBe('alert')
  })

  test('important colour (2)', async () => {
    const screen = await render(TAlert, { props: { important: true, color: 'danger' } })
    const root = element(screen.container, '.alert-important.alert-danger')
    expect(getComputedStyle(root).color).toBe('rgb(255, 255, 255)')
    const background = getComputedStyle(root).backgroundColor
    await screen.rerender({ important: false })
    expect(getComputedStyle(root).backgroundColor).not.toBe(background)
  })

  test('trimmed headings, slots and heading fallback (3)', async () => {
    const props: InstanceType<typeof TAlert>['$props'] = { title: '  Upload failed  ' }
    const screen = await render(TAlert, { props, slots: { default: () => 'Try again' } })
    expect(element(screen.container, 'h4.alert-heading').textContent).toBe('Upload failed')
    expect(element(screen.container, 'div.alert-description').textContent).toBe('Try again')
    await screen.rerender({ level: 2 })
    expect(element(screen.container, 'h2.alert-heading').textContent).toBe('Upload failed')
    await screen.rerender({ level: 9 as HeadingLevel })
    expect(element(screen.container, 'h4.alert-heading').textContent).toBe('Upload failed')
    await screen.rerender({ title: '  ' })
    expect(screen.container.querySelector('.alert-heading, .alert-description')).toBeNull()
    const slotted = await render(TAlert, { slots: { title: () => 'Saved', default: () => 'Ready' } })
    expect(element(slotted.container, 'h4.alert-heading').textContent).toBe('Saved')
    expect(element(slotted.container, '.alert-description').textContent).toBe('Ready')
  })

  test('title-only alerts omit the description wrapper', async () => {
    const screen = await render(TAlert, { props: { title: 'Saved' } })
    expect(element(screen.container, 'h4.alert-heading').textContent).toBe('Saved')
    expect(screen.container.querySelector('.alert-description')).toBeNull()
  })

  test('decorative icon is a direct positioned first child (4)', async () => {
    const screen = await render(TAlert, {
      slots: {
        icon: () =>
          h('svg', { class: 'icon', viewBox: '0 0 24 24' }, [h('circle', { cx: 12, cy: 12, r: 6 })]),
        default: () => h('span', 'Saved'),
      },
    })
    const root = element(screen.container, '.alert')
    const icon = element(root, 'div.alert-icon')
    expect(icon.getAttribute('aria-hidden')).toBe('true')
    expect(root.firstElementChild).toBe(icon)
    expect(icon.parentElement).toBe(root)
    expect(getComputedStyle(icon).position).toBe('absolute')
    expect(element(root, ':scope > span').getBoundingClientRect().left).toBeGreaterThan(
      icon.getBoundingClientRect().right,
    )
  })

  test('dismissal, native keyboard, model reopening and locale (5)', async () => {
    const updates: boolean[] = []
    const open = ref(true)
    const screen = await render({
      setup() {
        return () =>
          h(
            TAlert,
            {
              open: open.value,
              dismissible: true,
              'onUpdate:open': (value: boolean) => {
                updates.push(value)
                open.value = value
              },
            },
            () => 'Saved',
          )
      },
    })
    let root = element(screen.container, '.alert-dismissible')
    let button = element(root, 'button.btn-close')
    expect(button.getAttribute('type')).toBe('button')
    expect(button.getAttribute('aria-label')).toBe('Close')
    await userEvent.click(button)
    expect(screen.container.querySelector('.alert')).toBeNull()
    expect(updates).toEqual([false])
    open.value = true
    await nextTick()
    root = element(screen.container, '.alert')
    button = element(root, 'button')
    button.focus()
    await userEvent.keyboard('{Enter}')
    expect(screen.container.querySelector('.alert')).toBeNull()
    expect(updates).toEqual([false, false])
    const closed = await render(TAlert, { props: { open: false } })
    expect(closed.container.children).toHaveLength(0)
    const uncontrolled = await render(TAlert, { props: { dismissible: true } })
    await userEvent.click(element(uncontrolled.container, 'button'))
    expect(uncontrolled.container.querySelector('.alert')).toBeNull()
    const configured = await render(TConfigProvider, {
      props: { locale: { close: 'Dismiss' } },
      slots: { default: () => h(TAlert, { dismissible: true }) },
    })
    expect(element(configured.container, 'button').getAttribute('aria-label')).toBe('Dismiss')
  })

  test('axe with contrast for default messages (6)', async () => {
    const screen = await render({
      render: () =>
        h('main', [
          h(TAlert, null, () => 'Saved'),
          h(
            TAlert,
            { title: 'Saved' },
            {
              icon: () => h('svg', { class: 'icon', viewBox: '0 0 24 24' }),
            },
          ),
          h(TAlert, { dismissible: true }, () => 'Storage nearly full'),
        ]),
    })
    expectClassContract(screen.container)
    await expectNoAxeViolations(screen.container, {}, { incomplete: true })
  })

  test('axe and class contract for tinted, important and colour sweeps (6)', async () => {
    const screen = await render({
      render: () =>
        h('main', [
          h(
            TAlert,
            { title: 'Upload failed' },
            {
              icon: () => h('svg', { class: 'icon', viewBox: '0 0 24 24' }),
              default: () => 'Try again',
            },
          ),
          h(
            TAlert,
            { color: 'danger', title: 'Upload failed' },
            {
              icon: () => h('svg', { class: 'icon', viewBox: '0 0 24 24' }),
              default: () => 'Try again',
            },
          ),
          h(TAlert, { color: 'warning', dismissible: true }, () => 'Storage nearly full'),
          h(TAlert, { important: true, color: 'success' }, () => 'Saved'),
          ...tablerColors.map((color) => h(TAlert, { color }, () => 'Saved')),
        ]),
    })
    expectClassContract(screen.container)
    await expectNoAxeViolations(screen.container, { rules: { 'color-contrast': { enabled: false } } })
  })
})
