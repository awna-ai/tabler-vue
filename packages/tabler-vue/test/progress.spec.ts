import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { cleanup, render } from 'vitest-browser-vue'
import { h } from 'vue'
import {
  TProgress,
  TConfigProvider,
  tablerColors,
  type TablerColor,
  type ProgressSize,
  type ProgressSegment,
} from '../src/index'
import { expectNoAxeViolations } from './support/axe'
import { expectClassContract } from './support/class-contract'

function element(root: Element, selector: string): HTMLElement {
  const found = root.querySelector<HTMLElement>(selector)
  if (!found) throw new Error(`Missing ${selector}`)
  return found
}

describe.each(['light', 'dark'])('%s progress', (theme) => {
  beforeEach(() => {
    document.documentElement.setAttribute('data-bs-theme', theme)
  })
  afterEach(() => {
    cleanup()
    document.documentElement.removeAttribute('data-bs-theme')
  })

  test('single values, geometry, clamping and finite maximum (10)', async () => {
    const props: InstanceType<typeof TProgress>['$props'] = { value: 40 }
    const screen = await render(TProgress, { props })
    const root = element(screen.container, 'div.progress[role="progressbar"]')
    const bar = element(root, 'div.progress-bar')
    expect(root.getAttribute('aria-valuemin')).toBe('0')
    expect(root.getAttribute('aria-valuemax')).toBe('100')
    expect(root.getAttribute('aria-valuenow')).toBe('40')
    expect(root.getAttribute('aria-label')).toBe('Progress')
    expect(root.children).toHaveLength(1)
    expect(bar.style.width).toBe('40%')
    expect(
      Math.abs(bar.getBoundingClientRect().width - root.getBoundingClientRect().width * 0.4),
    ).toBeLessThanOrEqual(1)
    await screen.rerender({ max: 200, value: 50 })
    expect(bar.style.width).toBe('25%')
    expect(root.getAttribute('aria-valuemax')).toBe('200')
    for (const [value, expected] of [
      [150, 100],
      [-5, 0],
      [NaN, 0],
      [Infinity, 0],
      ['40', 0],
    ] as const) {
      await screen.rerender({ max: 100, value: value as number })
      expect(root.getAttribute('aria-valuenow')).toBe(String(expected))
      expect(bar.style.width).toBe(`${String(expected)}%`)
    }
    for (const max of [0, NaN, -1, Infinity, '200']) {
      await screen.rerender({ max: max as number, value: 40 })
      expect(root.getAttribute('aria-valuemax')).toBe('100')
      expect(bar.style.width).toBe('40%')
    }
  })

  test('trimmed labels, locale and bar colours (11)', async () => {
    const props: InstanceType<typeof TProgress>['$props'] = { label: '  Upload  ', color: 'green' }
    const screen = await render(TProgress, { props })
    const root = element(screen.container, '.progress')
    const bar = element(root, '.progress-bar')
    expect(root.getAttribute('aria-label')).toBe('Upload')
    expect(bar.className).toBe('progress-bar bg-green')
    await screen.rerender({ label: ' ' })
    expect(root.getAttribute('aria-label')).toBe('Progress')
    for (const color of tablerColors) {
      await screen.rerender({ color })
      expect(bar.className).toBe(`progress-bar bg-${color}`)
      expectClassContract(root)
    }
    await screen.rerender({ color: 'toString' as TablerColor })
    expect(bar.className).toBe('progress-bar')
    const configured = await render(TConfigProvider, {
      props: { locale: { progress: 'Completion' } },
      slots: { default: () => h(TProgress) },
    })
    expect(element(configured.container, '.progress').getAttribute('aria-label')).toBe('Completion')
  })

  test('stripes, animation and indeterminate semantics (12)', async () => {
    const props: InstanceType<typeof TProgress>['$props'] = { value: 40, striped: true }
    const screen = await render(TProgress, { props })
    const root = element(screen.container, '.progress')
    const bar = element(root, '.progress-bar')
    expect(bar.className).toBe('progress-bar progress-bar-striped')
    await screen.rerender({ animated: true })
    expect(bar.className).toBe('progress-bar progress-bar-striped progress-bar-animated')
    await screen.rerender({ striped: false })
    expect(bar.className).toBe('progress-bar')
    await screen.rerender({ indeterminate: true, striped: true, color: 'blue' })
    expect(bar.className).toBe('progress-bar bg-blue progress-bar-indeterminate')
    expect(bar.style.width).toBe('')
    expect(root.hasAttribute('aria-valuenow')).toBe(false)
  })

  test('track sizes and invalid size (13)', async () => {
    const props: InstanceType<typeof TProgress>['$props'] = {}
    const screen = await render(TProgress, { props })
    const root = element(screen.container, '.progress')
    expect(root.className).toBe('progress')
    expect(getComputedStyle(root).height).toBe('8px')
    for (const [size, height] of [
      ['sm', '4px'],
      ['lg', '12px'],
      ['xl', '16px'],
    ] as const) {
      await screen.rerender({ size })
      expect(root.className).toBe(`progress progress-${size}`)
      expect(getComputedStyle(root).height).toBe(height)
    }
    await screen.rerender({ size: 'toString' as ProgressSize })
    expect(root.className).toBe('progress')
    expect(getComputedStyle(root).height).toBe('8px')
  })

  test('stacked tracks own names, widths, sizes and ignore single props (14)', async () => {
    const segments = [
      { value: 30, color: 'primary', label: 'Used' },
      { value: 20, color: 'warning', label: 'Reserved' },
    ] as const
    const props: InstanceType<typeof TProgress>['$props'] = {
      segments,
      value: 99,
      label: 'Ignored',
      color: 'red',
      indeterminate: true,
      striped: true,
      animated: true,
    }
    const screen = await render(TProgress, { props })
    const root = element(screen.container, 'div.progress-stacked')
    expect(root.hasAttribute('role')).toBe(false)
    expect(root.hasAttribute('aria-label')).toBe(false)
    expect(root.children).toHaveLength(2)
    for (const [index, width, value, label, color] of [
      [0, '30%', '30', 'Used', 'primary'],
      [1, '20%', '20', 'Reserved', 'warning'],
    ] as const) {
      const track = root.children[index] as HTMLElement
      const bar = element(track, 'div.progress-bar')
      expect(track.className).toBe('progress')
      expect(track.getAttribute('role')).toBe('progressbar')
      expect(track.getAttribute('aria-valuemin')).toBe('0')
      expect(track.getAttribute('aria-valuemax')).toBe('100')
      expect(track.getAttribute('aria-valuenow')).toBe(value)
      expect(track.getAttribute('aria-label')).toBe(label)
      expect(track.style.width).toBe(width)
      expect(bar.className).toBe(`progress-bar bg-${color}`)
      expect(bar.style.width).toBe('')
      expect(
        Math.abs(bar.getBoundingClientRect().width - track.getBoundingClientRect().width),
      ).toBeLessThanOrEqual(1)
    }
    await screen.rerender({ size: 'sm' })
    expect(root.className).toBe('progress-stacked progress-sm')
    for (const track of root.children) {
      expect(track.className).toBe('progress progress-sm')
      expect(getComputedStyle(track).height).toBe('4px')
    }
    await screen.rerender({
      max: 200,
      segments: [{ value: NaN }, { value: 50, label: '  Storage  ', striped: true, animated: true }],
    })
    expect((root.children[0] as HTMLElement).style.width).toBe('0%')
    expect(root.children[0]?.getAttribute('aria-label')).toBe('Progress')
    expect(root.children[1]?.getAttribute('aria-label')).toBe('Storage')
    expect(root.children[1]?.getAttribute('aria-valuemax')).toBe('200')
    expect((root.children[1] as HTMLElement).style.width).toBe('25%')
    expect(element(element(root, ':scope > .progress:nth-child(2)'), '.progress-bar').className).toBe(
      'progress-bar progress-bar-striped progress-bar-animated',
    )
    await screen.rerender({ segments: [], indeterminate: false })
    expect(element(screen.container, '.progress[role="progressbar"]').getAttribute('aria-label')).toBe(
      'Ignored',
    )
    expect(screen.container.querySelector('.progress-stacked')).toBeNull()
  })

  test('over-full stacked segments shrink proportionally without changing their values', async () => {
    const screen = await render(TProgress, { props: { segments: [{ value: 60 }, { value: 60 }] } })
    const root = element(screen.container, '.progress-stacked')
    expect(root.children).toHaveLength(2)
    const rootWidth = root.getBoundingClientRect().width
    expect(rootWidth).toBeGreaterThan(0)
    let totalWidth = 0
    for (const track of root.children) {
      expect((track as HTMLElement).style.width).toBe('60%')
      expect(track.getAttribute('aria-valuenow')).toBe('60')
      const width = track.getBoundingClientRect().width
      expect(Math.abs(width - rootWidth / 2)).toBeLessThanOrEqual(1)
      totalWidth += width
    }
    expect(Math.abs(totalWidth - rootWidth)).toBeLessThanOrEqual(1)
  })

  test('non-object segments are ignored and an empty filtered list uses single mode', async () => {
    const warn = vi.spyOn(console, 'warn')
    const error = vi.spyOn(console, 'error')
    try {
      const screen = await render(TProgress, {
        props: { segments: [null, { value: 30, label: 'Used' }, undefined] as unknown as ProgressSegment[] },
      })
      const root = element(screen.container, '.progress-stacked')
      expect(root.children).toHaveLength(1)
      const track = element(root, '.progress[role="progressbar"]')
      expect(track.getAttribute('aria-label')).toBe('Used')
      expect(track.getAttribute('aria-valuenow')).toBe('30')
      await screen.rerender({ segments: [null] as unknown as ProgressSegment[] })
      expect(screen.container.querySelector('.progress-stacked')).toBeNull()
      expect(element(screen.container, '.progress[role="progressbar"]').getAttribute('aria-valuenow')).toBe(
        '0',
      )
      expect(warn).not.toHaveBeenCalled()
      expect(error).not.toHaveBeenCalled()
    } finally {
      warn.mockRestore()
      error.mockRestore()
    }
  })

  test('axe with contrast and class contract (15)', async () => {
    const screen = await render({
      render: () =>
        h('main', [
          h(TProgress, { label: 'Upload', value: 40 }),
          h(TProgress, { label: 'Storage', value: 60, color: 'green', striped: true, animated: true }),
          h(TProgress, { label: 'Upload', indeterminate: true }),
          h(TProgress, {
            segments: [
              { value: 30, color: 'primary', label: 'Used' },
              { value: 20, color: 'warning', label: 'Reserved' },
            ],
          }),
        ]),
    })
    expectClassContract(screen.container)
    await expectNoAxeViolations(screen.container, {}, { incomplete: true })
  })
})
