import { afterEach, beforeEach, describe, expect, test } from 'vitest'
import { cleanup, render } from 'vitest-browser-vue'
import { h } from 'vue'
import { userEvent } from 'vitest/browser'
import { TTag, TTagList, TConfigProvider } from '../src/index'
import { expectNoAxeViolations } from './support/axe'
import { expectClassContract } from './support/class-contract'

function element(root: Element, selector: string): HTMLElement {
  const found = root.querySelector<HTMLElement>(selector)
  if (!found) throw new Error(`Missing ${selector}`)
  return found
}

describe.each(['light', 'dark'])('%s tag', (theme) => {
  beforeEach(() => {
    document.documentElement.setAttribute('data-bs-theme', theme)
  })
  afterEach(() => {
    cleanup()
    document.documentElement.removeAttribute('data-bs-theme')
  })

  test('label is fallback content and removal is opt-in', async () => {
    const screen = await render(TTag, { props: { label: 'Design' } })
    expect(element(screen.container, 'span.tag').textContent).toBe('Design')
    expect(screen.container.querySelector('button')).toBeNull()
    const slotted = await render(TTag, { props: { label: 'Design' }, slots: { default: () => 'Storage' } })
    expect(element(slotted.container, '.tag').textContent).toBe('Storage')
  })

  test('visible labels are trimmed strings shared with the remove name', async () => {
    const props: InstanceType<typeof TTag>['$props'] = { label: '  Design  ', removable: true }
    const screen = await render(TTag, { props })
    const root = element(screen.container, '.tag')
    const button = element(root, 'button.btn-close')
    expect(root.textContent).toBe('Design')
    expect(button.getAttribute('aria-label')).toBe('Remove Design')
    await screen.rerender({ label: 5 as unknown as string })
    expect(root.textContent).toBe('')
    expect(button.getAttribute('aria-label')).toBe('Remove')
  })

  test('remove button has a distinct fallback name, a type and native activation', async () => {
    const removed: unknown[][] = []
    const props: InstanceType<typeof TTag>['$props'] = {
      label: ' Design ',
      removable: true,
      onRemove: (...args) => removed.push(args),
    }
    const screen = await render(TTag, { props })
    const button = element(screen.container, 'button.btn-close')
    expect(button.getAttribute('type')).toBe('button')
    expect(button.getAttribute('aria-label')).toBe('Remove Design')
    await userEvent.click(button)
    expect(removed).toEqual([[]])
    expect(element(screen.container, '.tag').textContent.trim()).toBe('Design')
    button.focus()
    await userEvent.keyboard('{Enter}')
    expect(removed).toEqual([[], []])
    await screen.rerender({ removeLabel: ' Drop Design ' })
    expect(button.getAttribute('aria-label')).toBe('Drop Design')
    await screen.rerender({ removeLabel: '   ' })
    expect(button.getAttribute('aria-label')).toBe('Remove Design')
    await screen.rerender({ label: undefined })
    expect(button.getAttribute('aria-label')).toBe('Remove')
    await screen.rerender({ label: '   ', removeLabel: 5 as unknown as string })
    expect(button.getAttribute('aria-label')).toBe('Remove')
    const configured = await render(TConfigProvider, {
      props: { locale: { removeTag: 'Drop {label}', remove: 'Drop' } },
      slots: { default: () => [h(TTag, { label: 'Design', removable: true }), h(TTag, { removable: true })] },
    })
    expect(
      [...configured.container.querySelectorAll('button')].map((el) => el.getAttribute('aria-label')),
    ).toEqual(['Drop Design', 'Drop'])
  })

  test('plain and removable tags and their list pass axe with contrast and class contract', async () => {
    const screen = await render({
      render: () =>
        h('main', [
          h(TTag, { label: 'Storage' }),
          h(TTag, { label: 'Design', removable: true }),
          h(TTagList, null, () => [
            h(TTag, { label: 'Storage' }),
            h(TTag, { label: 'Design', removable: true }),
          ]),
        ]),
    })
    const root = element(screen.container, 'div.tag-list')
    expect(root.children).toHaveLength(2)
    expect(root.className).toBe('tag-list')
    expect(screen.container.querySelector('.tags-list')).toBeNull()
    expect(getComputedStyle(root).display).toBe('flex')
    expectClassContract(screen.container)
    await expectNoAxeViolations(screen.container)
  })
})
