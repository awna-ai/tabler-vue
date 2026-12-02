import { afterEach, beforeEach, describe, expect, test } from 'vitest'
import { cleanup, render } from 'vitest-browser-vue'
import { h } from 'vue'
import { TButton, TButtonList, type ButtonListAlign } from '../src/index'
import { expectNoAxeViolations } from './support/axe'
import { expectClassContract } from './support/class-contract'

function element(root: Element, selector: string): HTMLElement {
  const found = root.querySelector<HTMLElement>(selector)
  if (!found) throw new Error(`Missing ${selector}`)
  return found
}

describe.each(['light', 'dark'])('%s button-list', (theme) => {
  beforeEach(() => {
    document.documentElement.setAttribute('data-bs-theme', theme)
  })
  afterEach(() => {
    cleanup()
    document.documentElement.removeAttribute('data-bs-theme')
  })

  test('wraps buttons with guarded alignment and native attributes', async () => {
    const props: InstanceType<typeof TButtonList>['$props'] = {}
    const screen = await render(TButtonList, {
      props,
      slots: { default: () => [h(TButton, null, () => 'Save'), h(TButton, null, () => 'Cancel')] },
      attrs: { role: 'group', 'aria-label': 'Storage actions', style: 'width: 600px' },
    })
    const root = element(screen.container, 'div.btn-list')
    expect(root.querySelectorAll('button')).toHaveLength(2)
    expect(getComputedStyle(root).display).toBe('flex')
    expect(getComputedStyle(root).flexWrap).toBe('wrap')
    for (const [align, classes] of [
      ['center', 'btn-list btn-list-center'],
      ['end', 'btn-list justify-content-end'],
      ['start', 'btn-list'],
      ['toString', 'btn-list'],
    ]) {
      await screen.rerender({ align: align as ButtonListAlign })
      expect(root.className).toBe(classes)
      const list = root.getBoundingClientRect()
      const first = element(root, 'button:first-child').getBoundingClientRect()
      const last = element(root, 'button:last-child').getBoundingClientRect()
      if (align === 'end') {
        expect(Math.abs(last.right - list.right)).toBeLessThanOrEqual(1)
      } else if (align === 'center') {
        expect(Math.abs(first.left - list.left - (list.right - last.right))).toBeLessThanOrEqual(1)
      } else {
        expect(Math.abs(first.left - list.left)).toBeLessThanOrEqual(1)
      }
      expectClassContract(root)
    }
    Object.defineProperty(Object.prototype, 'inheritedButtonListAlign', {
      value: 'btn-list-center',
      configurable: true,
    })
    try {
      await screen.rerender({ align: 'inheritedButtonListAlign' as ButtonListAlign })
      expect(root.className).toBe('btn-list')
    } finally {
      Reflect.deleteProperty(Object.prototype, 'inheritedButtonListAlign')
    }
    expect(root.getAttribute('role')).toBe('group')
    expect(root.getAttribute('aria-label')).toBe('Storage actions')
    await expectNoAxeViolations(screen.container)
    const plain = await render(TButtonList)
    expect(element(plain.container, '.btn-list').hasAttribute('role')).toBe(false)
  })
})
