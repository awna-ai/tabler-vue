import { afterEach, beforeEach, describe, expect, test } from 'vitest'
import { cleanup, render } from 'vitest-browser-vue'
import { h } from 'vue'
import {
  TAvatar,
  TAvatarList,
  TConfigProvider,
  tablerColors,
  type AvatarSize,
  type AvatarShape,
  type TablerColor,
} from '../src/index'
import { expectNoAxeViolations } from './support/axe'
import { expectClassContract } from './support/class-contract'

function element(root: Element, selector: string): HTMLElement {
  const found = root.querySelector<HTMLElement>(selector)
  if (!found) throw new Error(`Missing ${selector}`)
  return found
}

describe.each(['light', 'dark'])('%s avatar', (theme) => {
  beforeEach(() => {
    document.documentElement.setAttribute('data-bs-theme', theme)
  })
  afterEach(() => {
    cleanup()
    document.documentElement.removeAttribute('data-bs-theme')
  })

  const image =
    'data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" width="1" height="1"%3E%3Cpath fill="navy" d="M0 0h1v1H0z"/%3E%3C/svg%3E'

  test('initials inherit the round default, without an image role or style', async () => {
    const props: InstanceType<typeof TAvatar>['$props'] = { initials: 'al' }
    const screen = await render(TAvatar, { props })
    const root = element(screen.container, 'span.avatar')
    expect(root.textContent).toBe('al')
    expect(root.hasAttribute('role')).toBe(false)
    expect(root.hasAttribute('aria-label')).toBe(false)
    expect(root.hasAttribute('style')).toBe(false)
    expect(getComputedStyle(root).textTransform).toBe('uppercase')
    expect(getComputedStyle(root).width).toBe('40px')
    expect(getComputedStyle(root).borderRadius).not.toBe('0px')
    await screen.rerender({ initials: ' al ' })
    expect(root.textContent).toBe('al')
    for (const initials of [' ', 5]) {
      await screen.rerender({ initials: initials as string })
      expect(root.textContent).toBe('')
    }
  })

  test('sizes and shapes use only own map entries', async () => {
    const props: InstanceType<typeof TAvatar>['$props'] = {}
    const screen = await render(TAvatar, { props })
    const root = element(screen.container, '.avatar')
    const circleRadius = parseFloat(getComputedStyle(root).borderRadius)
    expect(root.className).toBe('avatar')
    for (const size of ['xxs', 'xs', 'sm', 'md', 'lg', 'xl', '2xl'] as const) {
      await screen.rerender({ size })
      expect(root.className).toBe(`avatar avatar-${size}`)
      if (size === 'xl') expect(getComputedStyle(root).width).toBe('80px')
      expectClassContract(root)
    }
    await screen.rerender({ size: 'toString' as AvatarSize, shape: 'square' })
    expect(root.className).toBe('avatar avatar-square')
    expect(parseFloat(getComputedStyle(root).borderRadius)).toBeLessThan(circleRadius)
    await screen.rerender({ shape: 'toString' as AvatarShape, size: undefined })
    expect(root.className).toBe('avatar')
    // Vue ignores inherited functions as classes, so an inherited string also pins the guard.
    Object.defineProperty(Object.prototype, 'inheritedAvatarSize', { value: 'avatar-xl', configurable: true })
    try {
      await screen.rerender({ size: 'inheritedAvatarSize' as AvatarSize })
      expect(root.className).toBe('avatar')
    } finally {
      Reflect.deleteProperty(Object.prototype, 'inheritedAvatarSize')
    }
    Object.defineProperty(Object.prototype, 'inheritedAvatarShape', {
      value: 'avatar-square',
      configurable: true,
    })
    try {
      await screen.rerender({ shape: 'inheritedAvatarShape' as AvatarShape, size: undefined })
      expect(root.className).toBe('avatar')
    } finally {
      Reflect.deleteProperty(Object.prototype, 'inheritedAvatarShape')
    }
  })

  test('images replace initials and hostile sources cannot add declarations', async () => {
    const props: InstanceType<typeof TAvatar>['$props'] = { src: image, initials: 'AL' }
    const screen = await render(TAvatar, { props })
    const root = element(screen.container, '.avatar')
    expect(root.style.backgroundImage).toContain('data:image/svg+xml,')
    expect(root.style.backgroundImage).toContain('%3C/svg%3E')
    expect(root.textContent).toBe('')
    const color = getComputedStyle(root).color
    await screen.rerender({ src: 'x"); color: rgb(255, 0, 0); --probe: ("y' })
    expect(root.style.backgroundImage).toContain('color: rgb(255, 0, 0)')
    expect(root.style.color).toBe('')
    expect(root.style.getPropertyValue('--probe')).toBe('')
    expect(getComputedStyle(root).color).toBe(color)
    for (const src of ['  ', 5]) {
      await screen.rerender({ src: src as string })
      expect(root.style.backgroundImage).toBe('')
      expect(root.getAttribute('style') ?? '').toBe('')
      expect(root.textContent).toBe('AL')
    }
  })

  test('labels name images and links while native attributes fall through', async () => {
    const props: InstanceType<typeof TAvatar>['$props'] & { id: string; 'data-test': string; href: string } =
      {
        label: ' Ana Lopez ',
        id: 'person',
        'data-test': 'avatar',
        href: '/people/1',
      }
    const screen = await render(TAvatar, { props })
    let root = element(screen.container, 'span.avatar')
    expect(root.getAttribute('role')).toBe('img')
    expect(root.getAttribute('aria-label')).toBe('Ana Lopez')
    expect(root.querySelector('.visually-hidden')).toBeNull()
    expect(root.id).toBe('person')
    expect(root.getAttribute('data-test')).toBe('avatar')
    for (const label of ['  ', 5]) {
      await screen.rerender({ label: label as string })
      expect(root.hasAttribute('role')).toBe(false)
      expect(root.hasAttribute('aria-label')).toBe(false)
    }
    await screen.rerender({ as: 'a', label: 'Ana Lopez', initials: 'AL' })
    root = element(screen.container, 'a.avatar[href="/people/1"]')
    expect(root.hasAttribute('aria-label')).toBe(false)
    expect(root.hasAttribute('role')).toBe(false)
    expect(element(root, 'span.visually-hidden').textContent.trim()).toBe('Ana Lopez')
    expect(root.textContent.replace(/\s+/g, ' ').trim()).toBe('AL Ana Lopez')
    await screen.rerender({ src: image, initials: undefined })
    expect(element(root, 'span.visually-hidden').textContent.trim()).toBe('Ana Lopez')
    expect(root.textContent.replace(/\s+/g, ' ').trim()).toBe('Ana Lopez')
    for (const label of ['  ', 5]) {
      await screen.rerender({ label: label as string })
      expect(root.querySelector('span.visually-hidden')).toBeNull()
    }
    await screen.rerender({ as: 'button' as 'span', label: 'Ana Lopez' })
    expect(element(screen.container, 'span.avatar').getAttribute('role')).toBe('img')
  })

  test('status is an empty hidden last badge and the slot replaces initials', async () => {
    const props: InstanceType<typeof TAvatar>['$props'] = { status: 'success', initials: 'AL' }
    const screen = await render(TAvatar, { props })
    const root = element(screen.container, '.avatar')
    const badge = element(root, 'span.badge.bg-success[aria-hidden="true"]')
    expect(root.lastElementChild).toBe(badge)
    expect(badge.childNodes).toHaveLength(0)
    expect(getComputedStyle(badge).position).toBe('absolute')
    for (const status of tablerColors) {
      await screen.rerender({ status })
      expect(element(root, '.badge').className).toBe(`badge bg-${status}`)
      expectClassContract(root)
    }
    await screen.rerender({ status: 'toString' as TablerColor })
    expect(root.querySelector('.badge')).toBeNull()
    Object.defineProperty(Object.prototype, 'inheritedAvatarStatus', {
      value: 'bg-success',
      configurable: true,
    })
    try {
      await screen.rerender({ status: 'inheritedAvatarStatus' as TablerColor })
      expect(root.querySelector('.badge')).toBeNull()
    } finally {
      Reflect.deleteProperty(Object.prototype, 'inheritedAvatarStatus')
    }
    const slotted = await render(TAvatar, {
      props: { initials: 'AL', src: image },
      slots: { default: () => h('svg', { class: 'icon', 'aria-hidden': 'true', viewBox: '0 0 24 24' }) },
    })
    expect(element(slotted.container, 'svg.icon')).toBeTruthy()
    expect(element(slotted.container, '.avatar').textContent).toBe('')
    const slottedInitials = await render(TAvatar, {
      props: { initials: 'AL' },
      slots: { default: () => h('svg', { class: 'icon', 'aria-hidden': 'true', viewBox: '0 0 24 24' }) },
    })
    const slottedAvatar = element(slottedInitials.container, '.avatar')
    expect(element(slottedAvatar, 'svg.icon')).toBeTruthy()
    expect(slottedAvatar.textContent.replace(/\s+/g, ' ').trim()).not.toContain('AL')
  })

  test('link labels precede the last status badge', async () => {
    const screen = await render(TAvatar, {
      props: { as: 'a', href: '/people/1', initials: 'AL', label: 'Ana Lopez, online', status: 'success' },
    })
    const root = element(screen.container, 'a.avatar')
    const children = [...root.children]
    expect(children.slice(-2)).toEqual([element(root, 'span.visually-hidden'), element(root, 'span.badge')])
  })

  test('lists wrap, stack, and share sizes with unsized avatars', async () => {
    const props: InstanceType<typeof TAvatarList>['$props'] = {}
    const screen = await render(TAvatarList, {
      props,
      slots: { default: () => ['AL', 'BM', 'CN'].map((initials) => h(TAvatar, { initials })) },
    })
    const root = element(screen.container, 'div.avatar-list')
    expect(root.children).toHaveLength(3)
    expect(getComputedStyle(root).display).toBe('flex')
    expect(getComputedStyle(root).flexWrap).toBe('wrap')
    await screen.rerender({ stacked: true, size: 'sm' })
    expect(root.className).toBe('avatar-list avatar-list-sm avatar-list-stacked')
    expect(getComputedStyle(element(root, '.avatar')).width).toBe('32px')
    expect(
      parseFloat(getComputedStyle(element(root, '.avatar:nth-child(2)')).marginInlineStart),
    ).toBeLessThan(0)
    for (const size of ['xxs', 'xs', 'sm', 'md', 'lg', 'xl', '2xl'] as const) {
      await screen.rerender({ size })
      expect(root.classList.contains(`avatar-list-${size}`)).toBe(true)
      expectClassContract(root)
    }
    await screen.rerender({ stacked: false, size: 'toString' as AvatarSize })
    expect(root.className).toBe('avatar-list')
    Object.defineProperty(Object.prototype, 'inheritedAvatarListSize', {
      value: 'avatar-list-sm',
      configurable: true,
    })
    try {
      await screen.rerender({ size: 'inheritedAvatarListSize' as AvatarSize })
      expect(root.className).toBe('avatar-list')
    } finally {
      Reflect.deleteProperty(Object.prototype, 'inheritedAvatarListSize')
    }
  })

  test('overflow floors finite positive numbers and uses the configured locale', async () => {
    const props: InstanceType<typeof TAvatarList>['$props'] = { overflow: 8 }
    const screen = await render(TAvatarList, { props })
    const root = element(screen.container, '.avatar-list')
    let overflow = element(root, 'span.avatar[role="img"]')
    expect(root.lastElementChild).toBe(overflow)
    expect(overflow.textContent).toBe('+8')
    expect(overflow.getAttribute('aria-label')).toBe('8 more')
    await screen.rerender({ overflow: 3.7 })
    overflow = element(root, '.avatar')
    expect(overflow.textContent).toBe('+3')
    expect(overflow.getAttribute('aria-label')).toBe('3 more')
    for (const value of [0, -2, NaN, Infinity, 0.9, '5']) {
      await screen.rerender({ overflow: value as number })
      expect(root.querySelector('.avatar')).toBeNull()
    }
    const configured = await render(TConfigProvider, {
      props: { locale: { avatarOverflow: 'Another {count}' } },
      slots: { default: () => h(TAvatarList, { overflow: 8 }) },
    })
    expect(element(configured.container, '.avatar').getAttribute('aria-label')).toBe('Another 8')
  })

  test('initials pass axe and the class contract (contrast checked in dark)', async () => {
    const screen = await render({ render: () => h('main', [h(TAvatar, { initials: 'AL' })]) })
    expectClassContract(screen.container)
    await expectNoAxeViolations(
      screen.container,
      theme === 'light' ? { rules: { 'color-contrast': { enabled: false } } } : {},
    )
  })

  test('named images, links, and stacked overflow lists pass axe and the class contract', async () => {
    const screen = await render({
      render: () =>
        h('main', [
          h(TAvatar, { src: image, label: 'Ana Lopez, online', status: 'success' }),
          h(TAvatar, { as: 'a', href: '/people/1', initials: 'AL', label: 'Ana Lopez' }),
          h(TAvatarList, { stacked: true, overflow: 8 }, () => [h(TAvatar, { initials: 'AL' })]),
          ...tablerColors.map((status) => h(TAvatar, { src: image, label: 'Ana Lopez, online', status })),
        ]),
    })
    expectClassContract(screen.container)
    await expectNoAxeViolations(screen.container, { rules: { 'color-contrast': { enabled: false } } })
  })
})
