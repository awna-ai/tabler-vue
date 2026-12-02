import { cdp, userEvent } from 'vitest/browser'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { cleanup, render } from 'vitest-browser-vue'
import { h, ref } from 'vue'
import { TSparkline } from '../src/index'
import { loadSparkline } from '../src/widgets/sparkline'
import { expectNoAxeViolations } from './support/axe'
import { expectClassContract } from './support/class-contract'
import { bodyChildren, expectWidgetReleased } from './support/widget-lifecycle'

function chart(root: ParentNode): HTMLElement {
  const found = root.querySelector<HTMLElement>('.sparkline')
  if (!found) throw new Error('Missing sparkline')
  return found
}

function svg(root: ParentNode): SVGSVGElement {
  const found = chart(root).querySelector<SVGSVGElement>('svg.sparkline-svg')
  if (!found) throw new Error('Missing svg')
  return found
}

// Resolves once the widget has loaded, registered its instance and drawn its chart.
async function loaded(root: ParentNode) {
  const Sparkline = await loadSparkline()
  await expect.poll(() => Sparkline.getInstance(chart(root))).not.toBeNull()
  return Sparkline
}

async function renderChart(props: { values: readonly number[] } & Record<string, unknown>) {
  const screen = await render({ render: () => h(TSparkline, { label: 'Signups', ...props }) })
  return { screen, root: screen.container }
}

async function reducedMotion<T>(body: () => Promise<T>): Promise<T> {
  const session = cdp()
  await session.send('Emulation.setEmulatedMedia', {
    features: [{ name: 'prefers-reduced-motion', value: 'reduce' }],
  })
  try {
    return await body()
  } finally {
    await session.send('Emulation.setEmulatedMedia', { features: [] })
  }
}

function themed(name: string, body: () => void): void {
  describe.each(['light', 'dark'])(`%s ${name}`, (theme) => {
    beforeEach(() => {
      document.documentElement.setAttribute('data-bs-theme', theme)
    })
    afterEach(() => {
      cleanup()
      vi.restoreAllMocks()
      document.documentElement.removeAttribute('data-bs-theme')
    })
    body()
  })
}

themed('sparkline', () => {
  test("draws Tabler's line chart, named by its label and its values", async () => {
    const { root } = await renderChart({ values: [3, 4, 2, 6] })
    expect(chart(root).tagName).toBe('SPAN')
    expect(chart(root).getAttribute('role')).toBe('img')
    expect(chart(root).getAttribute('aria-label')).toBe('Signups: 3, 4, 2, 6')
    await loaded(root)
    expect(svg(root).getAttribute('aria-hidden')).toBe('true')
    expect(svg(root).querySelectorAll('polyline')).toHaveLength(1)
    expectClassContract(root)
    await expectNoAxeViolations(root)
  })

  test('its name lists only the values Tabler draws', async () => {
    const { root } = await renderChart({ values: [1, Number.NaN, 3, Number.POSITIVE_INFINITY] })
    expect(chart(root).getAttribute('aria-label')).toBe('Signups: 1, 3')
  })

  test('valuesText replaces the values in its name', async () => {
    const { root } = await renderChart({ values: [1, 9], valuesText: 'up from 1 to 9' })
    expect(chart(root).getAttribute('aria-label')).toBe('Signups: up from 1 to 9')
  })

  test('draws bars, a win and loss chart and a circle', async () => {
    const bars = await renderChart({ values: [3, -1, 2], type: 'bar' })
    await loaded(bars.root)
    expect(svg(bars.root).querySelectorAll('rect')).toHaveLength(3)
    cleanup()
    const tristate = await renderChart({ values: [1, 0, -1, 1], type: 'tristate' })
    await loaded(tristate.root)
    expect(svg(tristate.root).querySelectorAll('rect')).toHaveLength(4)
    cleanup()
    const circle = await renderChart({ values: [72], type: 'circle', text: 'auto', square: true })
    await loaded(circle.root)
    expect(svg(circle.root).querySelectorAll('circle')).toHaveLength(2)
    expect(chart(circle.root).querySelector('.sparkline-label')?.textContent).toBe('72%')
    expect(chart(circle.root).classList.contains('sparkline-square')).toBe(true)
    expectClassContract(circle.root)
    await expectNoAxeViolations(circle.root)
  })

  test('passes its chart options to the widget', async () => {
    const { root } = await renderChart({
      values: [2, 8, 5],
      width: 120,
      height: 30,
      fill: true,
      spot: 'max',
      threshold: 4,
      min: 0,
      max: 10,
      text: 'peak',
    })
    await loaded(root)
    expect(svg(root).getAttribute('viewBox')).toBe('0 0 120 30')
    expect(svg(root).querySelector('path')).not.toBeNull()
    expect(svg(root).querySelector('circle')).not.toBeNull()
    expect(svg(root).querySelector('line[stroke-dasharray]')).not.toBeNull()
    expect(chart(root).querySelector('.sparkline-label')?.textContent).toBe('peak')
  })

  test('takes a colour, a size and the disabled look from literal classes', async () => {
    const { root } = await renderChart({ values: [1, 2], color: 'green', size: 'lg', disabled: true })
    expect([...chart(root).classList]).toEqual([
      'sparkline',
      'sparkline-lg',
      'text-green',
      'sparkline-disabled',
    ])
    cleanup()
    const small = await renderChart({ values: [1, 2], size: 'sm', color: 'nope' })
    expect([...chart(small.root).classList]).toEqual(['sparkline', 'sparkline-sm'])
    expectClassContract(small.root)
  })

  test('new values update the live chart and its name', async () => {
    const values = ref([1, 2, 3])
    const screen = await render({ render: () => h(TSparkline, { label: 'Load', values: values.value }) })
    const root = screen.container
    const Sparkline = await loaded(root)
    const instance = Sparkline.getInstance(chart(root))
    const drawn = svg(root)
    const create = vi.spyOn(Sparkline, 'getOrCreateInstance')
    values.value = [3, 2, 1]
    await expect.poll(() => chart(root).getAttribute('aria-label')).toBe('Load: 3, 2, 1')
    // Same shape: Tabler tweens the chart it has.
    await expect.poll(() => drawn.querySelector('polyline')?.getAttribute('points')).toBe('0,2 40,12 80,22')
    expect(svg(root)).toBe(drawn)
    expect(create).not.toHaveBeenCalled()
    expect(Sparkline.getInstance(chart(root))).toBe(instance)
    values.value.push(9)
    await expect
      .poll(() => svg(root).querySelector('polyline')?.getAttribute('points')?.split(' '))
      .toHaveLength(4)
  })

  test("reduced motion redraws at once instead of tweening, by Tabler's own rule", async () => {
    await reducedMotion(async () => {
      const values = ref([1, 2, 3])
      const screen = await render({ render: () => h(TSparkline, { label: 'Load', values: values.value }) })
      const root = screen.container
      await loaded(root)
      const drawn = svg(root)
      values.value = [3, 2, 1]
      await expect.poll(() => svg(root)).not.toBe(drawn)
      expect(svg(root).querySelector('polyline')?.getAttribute('points')).toBe('0,2 40,12 80,22')
    })
  })

  test('a new option recreates the widget on the current values', async () => {
    const type = ref<'line' | 'bar'>('line')
    const values = ref([1, 2])
    const screen = await render({
      render: () => h(TSparkline, { label: 'Load', values: values.value, type: type.value }),
    })
    const root = screen.container
    const Sparkline = await loaded(root)
    const first = Sparkline.getInstance(chart(root))
    values.value = [4, 5, 6]
    await expect.poll(() => chart(root).getAttribute('aria-label')).toBe('Load: 4, 5, 6')
    type.value = 'bar'
    await expect.poll(() => svg(root).querySelectorAll('rect')).toHaveLength(3)
    expect(Sparkline.getInstance(chart(root))).not.toBe(first)
    expect(chart(root).querySelectorAll('svg')).toHaveLength(1)
  })

  test('a values attribute that falls through chooses nothing, before or after an update', async () => {
    const values = ref([1, 2])
    const screen = await render({
      render: () =>
        h(TSparkline, {
          label: 'Load',
          values: values.value,
          'data-tblr-values': '9,9,9,9',
          'data-tblrvalues': '7,7,7,7,7',
          'data-bsvalues': '6,6,6,6,6,6',
          'data-bs-values': '8,8,8',
        }),
    })
    const root = screen.container
    await loaded(root)
    expect(svg(root).querySelector('polyline')?.getAttribute('points')?.split(' ')).toHaveLength(2)
    values.value = [5, 6, 7]
    await expect
      .poll(() => svg(root).querySelector('polyline')?.getAttribute('points')?.split(' '))
      .toHaveLength(3)
  })

  test('its label, values text and chart text stay text', async () => {
    const { root } = await renderChart({
      label: '<b>x</b>',
      values: [1, 2],
      valuesText: '<i>y</i>',
      text: '<img src=x>',
    })
    await loaded(root)
    expect(chart(root).getAttribute('aria-label')).toBe('<b>x</b>: <i>y</i>')
    expect(chart(root).querySelector('.sparkline-label')?.textContent).toBe('<img src=x>')
    expect(chart(root).querySelector('b, i, img')).toBeNull()
  })

  test('no values draws nothing', async () => {
    const { root } = await renderChart({ values: [] })
    await loaded(root)
    expect(chart(root).querySelector('svg')).toBeNull()
    expect(chart(root).getAttribute('aria-label')).toBe('Signups')
  })

  test('is not in the tab order', async () => {
    const screen = await render({
      render: () =>
        h('div', [
          h('button', 'before'),
          h(TSparkline, { label: 'x', values: [1, 2] }),
          h('button', 'after'),
        ]),
    })
    const [before, after] = screen.container.querySelectorAll('button')
    before?.focus()
    await userEvent.tab()
    expect(document.activeElement).toBe(after)
  })

  test('unmounting leaves no instance and no stray element', async () => {
    const before = bodyChildren()
    const { screen, root } = await renderChart({ values: [1, 2, 3], text: 'auto' })
    const Sparkline = await loaded(root)
    const element = chart(root)
    await screen.unmount()
    expectWidgetReleased(Sparkline, element, before, root)
  })

  test('a widget that fails to start emits load-error and keeps the named box', async () => {
    const Sparkline = await loadSparkline()
    const reason = new Error('create failed')
    vi.spyOn(Sparkline, 'getOrCreateInstance').mockImplementationOnce(() => {
      throw reason
    })
    const errors: unknown[] = []
    const { root } = await renderChart({
      values: [1, 2],
      'onLoad-error': (error: unknown) => errors.push(error),
    })
    await expect.poll(() => errors).toEqual([reason])
    expect(chart(root).getAttribute('aria-label')).toBe('Signups: 1, 2')
    expect(chart(root).querySelector('svg')).toBeNull()
  })
})
