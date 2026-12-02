import { afterEach, beforeEach, describe, expect, test } from 'vitest'
import { cleanup, render } from 'vitest-browser-vue'
import { h } from 'vue'
import { vi } from 'vitest'
import { TListGroup, TListGroupItem, tablerColors, type TablerColor } from '../src/index'
import { expectNoAxeViolations } from './support/axe'
import { expectClassContract } from './support/class-contract'

function element(root: Element, selector: string): HTMLElement {
  const found = root.querySelector<HTMLElement>(selector)
  if (!found) throw new Error(`Missing ${selector}`)
  return found
}

describe.each(['light', 'dark'])('%s list-group', (theme) => {
  beforeEach(() => {
    document.documentElement.setAttribute('data-bs-theme', theme)
  })
  afterEach(() => {
    cleanup()
    document.documentElement.removeAttribute('data-bs-theme')
  })

  test('bare group has only its base class', async () => {
    const screen = await render(TListGroup)
    expect(element(screen.container, 'div').className).toBe('list-group')
  })

  test('group modifiers keep items as direct children', async () => {
    const screen = await render(TListGroup, {
      props: { flush: true, hoverable: true },
      slots: {
        default: () => ['Home', 'Library', 'Data'].map((text) => h(TListGroupItem, null, () => text)),
      },
    })
    const root = element(screen.container, 'div.list-group.list-group-flush.list-group-hoverable')
    expect(root.querySelectorAll(':scope > div.list-group-item')).toHaveLength(3)
    expect(root.children).toHaveLength(3)
  })

  test('only links and buttons are action items and button type defaults safely', async () => {
    const screen = await render(TListGroupItem, {
      props: { as: 'a', href: '/library' },
      slots: { default: () => 'Library' },
    })
    expect(element(screen.container, 'a.list-group-item.list-group-item-action').getAttribute('href')).toBe(
      '/library',
    )
    expect(element(screen.container, 'a').hasAttribute('type')).toBe(false)
    await screen.rerender({ as: 'button' })
    expect(
      element(screen.container, 'button.list-group-item.list-group-item-action').getAttribute('type'),
    ).toBe('button')
    await screen.rerender({ type: 'submit' })
    expect(element(screen.container, 'button').getAttribute('type')).toBe('submit')
    await screen.rerender({ as: 'div' })
    const item = element(screen.container, 'div.list-group-item')
    expect(item.classList.contains('list-group-item-action')).toBe(false)
    expect(item.hasAttribute('type')).toBe(false)
  })

  test('active and disabled semantics follow each tag and disabled links prevent clicks', async () => {
    const onClick = vi.fn()
    const onClickCapture = vi.fn()
    const props: InstanceType<typeof TListGroupItem>['$props'] & {
      href?: string
      tabindex?: number
      onClick: () => void
      onClickCapture: () => void
    } = { as: 'button', active: true, disabled: true, onClick, onClickCapture }
    const screen = await render(TListGroupItem, {
      props,
      slots: { default: () => 'Library' },
    })
    const button = element(screen.container, 'button.active.disabled') as HTMLButtonElement
    expect(button.disabled).toBe(true)
    expect(button.getAttribute('aria-current')).toBe('true')
    await screen.rerender({ as: 'a', href: '/library', tabindex: 2 })
    const link = element(screen.container, 'a.disabled')
    expect(link.getAttribute('aria-disabled')).toBe('true')
    expect(link.getAttribute('tabindex')).toBe('-1')
    expect(link.hasAttribute('disabled')).toBe(false)
    const click = new MouseEvent('click', { bubbles: true, cancelable: true })
    link.dispatchEvent(click)
    expect(click.defaultPrevented).toBe(true)
    expect(onClick).not.toHaveBeenCalled()
    expect(onClickCapture).not.toHaveBeenCalled()
    await screen.rerender({ disabled: false, active: false })
    expect(link.getAttribute('tabindex')).toBe('2')
    expect(link.hasAttribute('aria-disabled')).toBe(false)
    expect(link.hasAttribute('aria-current')).toBe(false)
    // Prevent navigation after checking the enabled listener path.
    link.addEventListener(
      'click',
      (event) => {
        event.preventDefault()
      },
      { once: true },
    )
    // Vue's invoker timestamp check requires the click to be later than both listener attachments.
    const now = vi.spyOn(Date, 'now').mockReturnValue(Date.now() + 1000)
    try {
      link.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }))
    } finally {
      now.mockRestore()
    }
    expect(onClick).toHaveBeenCalledOnce()
    expect(onClickCapture).toHaveBeenCalledOnce()
    await screen.rerender({ as: 'div', disabled: true })
    const item = element(screen.container, 'div.disabled')
    expect(item.getAttribute('aria-disabled')).toBe('true')
    expect(item.hasAttribute('disabled')).toBe(false)
  })

  test('every colour maps and invalid colours emit no tint', async () => {
    const props: InstanceType<typeof TListGroupItem>['$props'] = {}
    const screen = await render(TListGroupItem, { props, slots: { default: () => 'Library' } })
    const item = element(screen.container, '.list-group-item')
    for (const color of tablerColors) {
      await screen.rerender({ color })
      expect(item.className).toBe(`list-group-item list-group-item-${color}`)
      expectClassContract(item)
    }
    for (const color of ['unknown', 'toString', '__proto__']) {
      await screen.rerender({ color: color as TablerColor })
      expect(item.className).toBe('list-group-item')
    }
    // Inherited function values normalize to no class in Vue; an inherited string pins the guard.
    Object.defineProperty(Object.prototype, 'inheritedListGroupColor', {
      value: 'list-group-item-red',
      configurable: true,
    })
    try {
      await screen.rerender({ color: 'inheritedListGroupColor' as TablerColor })
      expect(item.className).toBe('list-group-item')
    } finally {
      Reflect.deleteProperty(Object.prototype, 'inheritedListGroupColor')
    }
  })

  test('default active disabled and action items pass axe with contrast and class contract', async () => {
    const screen = await render({
      render: () =>
        h('main', [
          h(TListGroup, null, () => [
            h(TListGroupItem, { active: true }, () => 'Home'),
            h(TListGroupItem, { disabled: true }, () => 'Library'),
            h(TListGroupItem, { as: 'button' }, () => 'Data'),
          ]),
        ]),
    })
    expectClassContract(screen.container)
    await expectNoAxeViolations(screen.container)
  })
})
