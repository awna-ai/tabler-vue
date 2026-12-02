import { cdp, userEvent } from 'vitest/browser'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { cleanup, render } from 'vitest-browser-vue'
import { h, nextTick, ref } from 'vue'
import { TCountUp } from '../src/index'
import { loadCountUp } from '../src/widgets/count-up'
import { expectNoAxeViolations } from './support/axe'
import { expectClassContract } from './support/class-contract'
import { bodyChildren, expectWidgetReleased } from './support/widget-lifecycle'

function counter(root: ParentNode): HTMLElement {
  const found = root.querySelector<HTMLElement>('[data-test="count"]')
  if (!found) throw new Error('Missing counter')
  return found
}

// Resolves once the widget has loaded and registered its instance on the counter.
async function loaded(root: ParentNode) {
  const CountUp = await loadCountUp()
  await expect.poll(() => CountUp.getInstance(counter(root))).not.toBeNull()
  return CountUp
}

async function renderCount(props: { value: number } & Record<string, unknown>) {
  const screen = await render({
    render: () => h('p', [h(TCountUp, { 'data-test': 'count', ...props })]),
  })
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

themed('count up', () => {
  test('renders the plain number, then counts to it with grouping', async () => {
    const { root } = await renderCount({ value: 1234567, duration: 0 })
    expect(counter(root).tagName).toBe('SPAN')
    await loaded(root)
    await expect.poll(() => counter(root).textContent).toBe('1,234,567')
    expectClassContract(root)
    await expectNoAxeViolations(root)
  })

  test('formats with decimals, a prefix, a suffix and its own separators', async () => {
    const { root } = await renderCount({
      value: 1234.5,
      duration: 0,
      decimals: 2,
      prefix: '€',
      suffix: ' net',
      separator: '.',
      decimal: ',',
    })
    await loaded(root)
    await expect.poll(() => counter(root).textContent).toBe('€1.234,50 net')
  })

  test('grouping can be turned off', async () => {
    const { root } = await renderCount({ value: 98765, duration: 0, grouping: false })
    await loaded(root)
    await expect.poll(() => counter(root).textContent).toBe('98765')
  })

  test('a time value in minutes shows as hours and minutes, a negative one too', async () => {
    const { root } = await renderCount({ value: 208, duration: 0, format: 'time' })
    await loaded(root)
    await expect.poll(() => counter(root).textContent).toBe('3:28')
    cleanup()
    const negative = await renderCount({ value: -90, duration: 0, format: 'time' })
    await loaded(negative.root)
    await expect.poll(() => counter(negative.root).textContent).toBe('-1:30')
  })

  test('a formatter renders the number its own way', async () => {
    const { root } = await renderCount({
      value: 5,
      duration: 0,
      formatter: (value: number) => `${String(Math.round(value))} points`,
    })
    await loaded(root)
    await expect.poll(() => counter(root).textContent).toBe('5 points')
  })

  test('a value too large to read back from text still counts to it', async () => {
    const { root } = await renderCount({ value: 2e21, duration: 0, grouping: false })
    await loaded(root)
    // Tabler writes a number this large with an exponent, as `toFixed` does.
    await expect.poll(() => counter(root).textContent).toBe('2e+21')
  })

  test('a value that is not a finite number shows nothing and starts no count', async () => {
    const { root } = await renderCount({ value: Number.NaN, duration: 0 })
    const CountUp = await loadCountUp()
    await expect.poll(() => CountUp.getInstance(counter(root))).not.toBeNull()
    expect(counter(root).textContent).toBe('')
  })

  test('counts over its duration, emitting start and complete', async () => {
    const events: string[] = []
    const { root } = await renderCount({
      value: 500,
      duration: 0.3,
      onStart: () => events.push('start'),
      onComplete: () => events.push('complete'),
    })
    await loaded(root)
    await expect.poll(() => events).toEqual(['start'])
    await expect.poll(() => events).toEqual(['start', 'complete'])
    expect(counter(root).textContent).toBe('500')
  })

  test('counts from start', async () => {
    const seen = new Set<string>()
    const atStart: string[] = []
    const { root } = await renderCount({
      value: 100,
      start: 90,
      duration: 0.3,
      easing: false,
      // Tabler prints the start before it starts the count, so the number shown at the start event is the start.
      onStart: () => atStart.push(counter(root).textContent),
    })
    const observer = new MutationObserver(() => seen.add(counter(root).textContent))
    observer.observe(counter(root), { childList: true, characterData: true, subtree: true })
    await loaded(root)
    await expect.poll(() => counter(root).textContent).toBe('100')
    observer.disconnect()
    expect(atStart).toEqual(['90'])
    // Never the placeholder: Tabler's first frame can print a little below the start, as its clock starts before
    // the frame's own timestamp, so only a range is asserted for the frames.
    expect([...seen].filter((text) => !(Number(text) >= 80 && Number(text) <= 100))).toEqual([])
  })

  test("reduced motion shows the final number at once, by Tabler's own rule", async () => {
    await reducedMotion(async () => {
      const events: string[] = []
      const { root } = await renderCount({
        value: 4200,
        duration: 60,
        onComplete: () => events.push('complete'),
      })
      await loaded(root)
      await expect.poll(() => counter(root).textContent, { timeout: 1000 }).toBe('4,200')
      expect(events).toEqual(['complete'])
    })
  })

  test('waits until it scrolls into view, unless inView is off', async () => {
    const screen = await render({
      render: () =>
        h('div', [
          h('div', { style: 'height: 300vh' }),
          h(TCountUp, { 'data-test': 'late', value: 70, duration: 0 }),
          h(TCountUp, { 'data-test': 'now', value: 80, duration: 0, inView: false }),
        ]),
    })
    const late = screen.container.querySelector<HTMLElement>('[data-test="late"]')
    const now = screen.container.querySelector<HTMLElement>('[data-test="now"]')
    if (!late || !now) throw new Error('Missing counters')
    const CountUp = await loadCountUp()
    await expect.poll(() => CountUp.getInstance(late)).not.toBeNull()
    await expect.poll(() => now.textContent).toBe('80')
    expect(late.textContent).toBe('0')
    late.scrollIntoView()
    await expect.poll(() => late.textContent, { timeout: 5000 }).toBe('70')
  })

  test('a new value counts on in the live instance', async () => {
    const value = ref(100)
    const screen = await render({
      render: () => h(TCountUp, { 'data-test': 'count', value: value.value, duration: 0 }),
    })
    const root = screen.container
    const CountUp = await loaded(root)
    const instance = CountUp.getInstance(counter(root))
    await expect.poll(() => counter(root).textContent).toBe('100')
    const create = vi.spyOn(CountUp, 'getOrCreateInstance')
    value.value = 2500
    await expect.poll(() => counter(root).textContent).toBe('2,500')
    expect(create).not.toHaveBeenCalled()
    expect(CountUp.getInstance(counter(root))).toBe(instance)
  })

  test('a new option recreates the widget on the current value', async () => {
    const prefix = ref('$')
    const value = ref(1234)
    const screen = await render({
      render: () =>
        h(TCountUp, {
          'data-test': 'count',
          value: value.value,
          prefix: prefix.value,
          duration: 0,
          decimals: 0,
        }),
    })
    const root = screen.container
    const CountUp = await loaded(root)
    await expect.poll(() => counter(root).textContent).toBe('$1,234')
    const first = CountUp.getInstance(counter(root))
    value.value = 99.6
    await expect.poll(() => counter(root).textContent).toBe('$100')
    prefix.value = '£'
    await expect.poll(() => counter(root).textContent).toBe('£100')
    expect(CountUp.getInstance(counter(root))).not.toBe(first)
    // The new instance counts to the value itself, not to the rounded text the old one left.
    const second = CountUp.getInstance(counter(root)) as unknown as { _endVal: number }
    expect(second._endVal).toBe(99.6)
  })

  test("options on the element's data attributes choose nothing", async () => {
    const { root } = await renderCount({
      value: 1500,
      duration: 0,
      'data-bs-prefix': 'X',
      'data-countup': '{"suffix":"Y","useGrouping":false}',
    })
    await loaded(root)
    await expect.poll(() => counter(root).textContent).toBe('1,500')
  })

  test('its prefix, suffix and formatter output stay text', async () => {
    const { root } = await renderCount({ value: 3, duration: 0, prefix: '<b>', suffix: '</b>' })
    await loaded(root)
    await expect.poll(() => counter(root).textContent).toBe('<b>3</b>')
    cleanup()
    const formatted = await renderCount({ value: 3, duration: 0, formatter: () => '<img src=x>' })
    await loaded(formatted.root)
    await expect.poll(() => counter(formatted.root).textContent).toBe('<img src=x>')
    expect(formatted.root.querySelector('b, img')).toBeNull()
  })

  test('a decimal mark equal to the separator, or no decimal mark, still counts to the value', async () => {
    const { root } = await renderCount({
      value: 12.5,
      duration: 0,
      decimals: 1,
      decimal: ',',
      grouping: false,
    })
    await loaded(root)
    await expect.poll(() => counter(root).textContent).toBe('12,5')
    cleanup()
    const minus = await renderCount({ value: -5, duration: 0, separator: '-' })
    await loaded(minus.root)
    await expect.poll(() => counter(minus.root).textContent).toBe('-5')
  })

  test('a negative time waits for view and counts from start', async () => {
    const seen = new Set<string>()
    const screen = await render({
      render: () =>
        h('div', [
          h('div', { style: 'height: 300vh' }),
          h(TCountUp, { 'data-test': 'count', value: -90, start: -60, duration: 0, format: 'time' }),
        ]),
    })
    const root = screen.container
    await loaded(root)
    await expect.poll(() => counter(root).textContent).toBe('-1:00')
    const observer = new MutationObserver(() => seen.add(counter(root).textContent))
    observer.observe(counter(root), { childList: true, characterData: true, subtree: true })
    counter(root).scrollIntoView()
    await expect.poll(() => counter(root).textContent, { timeout: 5000 }).toBe('-1:30')
    observer.disconnect()
    expect([...seen]).toEqual(['-1:30'])
  })

  test('a separator or a decimal mark that is a digit still counts to the value', async () => {
    const { root } = await renderCount({ value: 1500, duration: 0, separator: '0' })
    await loaded(root)
    await expect.poll(() => counter(root).textContent).toBe('10500')
    cleanup()
    const decimal = await renderCount({ value: 12.5, duration: 0, decimals: 1, decimal: '0', separator: '1' })
    await loaded(decimal.root)
    await expect.poll(() => counter(decimal.root).textContent).toBe('1205')
  })

  test('with no IntersectionObserver it counts once, straight to the value', async () => {
    vi.stubGlobal('IntersectionObserver', undefined)
    try {
      const events: string[] = []
      const { root } = await renderCount({
        value: 100,
        duration: 0.2,
        onStart: () => events.push('start'),
        onComplete: () => events.push('complete'),
      })
      await loaded(root)
      await expect.poll(() => events).toEqual(['start', 'complete'])
      expect(counter(root).textContent).toBe('100')
      cleanup()
      // With inView off the component starts it too, which must not count a second time.
      const now: string[] = []
      const off = await renderCount({
        value: 60,
        duration: 0.2,
        inView: false,
        onStart: () => now.push('start'),
        onComplete: () => now.push('complete'),
      })
      await loaded(off.root)
      await expect.poll(() => now).toEqual(['start', 'complete'])
      expect(counter(off.root).textContent).toBe('60')
    } finally {
      vi.unstubAllGlobals()
    }
  })

  test('a new value before it scrolls into view waits, then counts to the newest', async () => {
    const value = ref(70)
    const events: string[] = []
    const screen = await render({
      render: () =>
        h('div', [
          h('div', { style: 'height: 300vh' }),
          h(TCountUp, {
            'data-test': 'count',
            value: value.value,
            duration: 0.2,
            onStart: () => events.push('start'),
          }),
        ]),
    })
    const root = screen.container
    await loaded(root)
    value.value = 80
    await nextTick()
    await nextTick()
    expect(counter(root).textContent).toBe('0')
    expect(events).toEqual([])
    counter(root).scrollIntoView()
    await expect.poll(() => counter(root).textContent, { timeout: 5000 }).toBe('80')
    expect(events).toEqual(['start'])
  })

  test('a value that turns into a non-number shows nothing, and a number again counts', async () => {
    const value = ref(5)
    const screen = await render({
      render: () => h(TCountUp, { 'data-test': 'count', value: value.value, duration: 0 }),
    })
    const root = screen.container
    await loaded(root)
    await expect.poll(() => counter(root).textContent).toBe('5')
    value.value = Number.NaN
    await expect.poll(() => counter(root).textContent).toBe('')
    value.value = 9
    await expect.poll(() => counter(root).textContent).toBe('9')
  })

  test('with no live widget a new value shows as the plain number', async () => {
    const CountUp = await loadCountUp()
    vi.spyOn(CountUp, 'getOrCreateInstance').mockImplementation(() => {
      throw new Error('create failed')
    })
    const value = ref(100)
    const errors: unknown[] = []
    const screen = await render({
      render: () =>
        h(TCountUp, {
          'data-test': 'count',
          value: value.value,
          duration: 0,
          'onLoad-error': (error: unknown) => errors.push(error),
        }),
    })
    const root = screen.container
    await expect.poll(() => errors).toHaveLength(1)
    expect(counter(root).textContent).toBe('100')
    value.value = 250
    await expect.poll(() => counter(root).textContent).toBe('250')
  })

  test('a formatter that throws is released, and a working one then starts', async () => {
    const formatter = ref<(value: number) => string>(() => {
      throw new Error('bad formatter')
    })
    const errors: unknown[] = []
    const screen = await render({
      render: () =>
        h(TCountUp, {
          'data-test': 'count',
          value: 7,
          duration: 0,
          formatter: formatter.value,
          'onLoad-error': (error: unknown) => errors.push(error),
        }),
    })
    const root = screen.container
    const CountUp = await loadCountUp()
    await expect.poll(() => errors).toHaveLength(1)
    expect(CountUp.getInstance(counter(root))).toBeNull()
    expect(counter(root).textContent).toBe('7')
    formatter.value = (value) => `${String(value)} pts`
    await expect.poll(() => counter(root).textContent).toBe('7 pts')
    expect(errors).toHaveLength(1)
  })

  test('a second failure with the same error still shows the plain number', async () => {
    const reason = new Error('bad formatter')
    const formatter = (): string => {
      throw reason
    }
    const duration = ref(0)
    const errors: unknown[] = []
    const screen = await render({
      render: () =>
        h(TCountUp, {
          'data-test': 'count',
          value: 7,
          duration: duration.value,
          formatter,
          'onLoad-error': (error: unknown) => errors.push(error),
        }),
    })
    const root = screen.container
    await expect.poll(() => errors).toEqual([reason])
    expect(counter(root).textContent).toBe('7')
    duration.value = 1
    await expect.poll(() => errors).toEqual([reason, reason])
    expect(counter(root).textContent).toBe('7')
  })

  test('a new value and a new option in one tick count once', async () => {
    const value = ref(100)
    const prefix = ref('$')
    const events: string[] = []
    const screen = await render({
      render: () =>
        h(TCountUp, {
          'data-test': 'count',
          value: value.value,
          prefix: prefix.value,
          duration: 0.2,
          onStart: () => events.push('start'),
          onComplete: () => events.push('complete'),
        }),
    })
    const root = screen.container
    await loaded(root)
    await expect.poll(() => events).toEqual(['start', 'complete'])
    events.length = 0
    value.value = 500
    prefix.value = '£'
    await expect.poll(() => counter(root).textContent).toBe('£500')
    await expect.poll(() => events).toEqual(['start', 'complete'])
  })

  test('is not in the tab order', async () => {
    const screen = await render({
      render: () =>
        h('div', [h('button', 'before'), h(TCountUp, { value: 3, duration: 0 }), h('button', 'after')]),
    })
    const [before, after] = screen.container.querySelectorAll('button')
    before?.focus()
    await userEvent.tab()
    expect(document.activeElement).toBe(after)
  })

  test('unmounting leaves no instance and no stray element', async () => {
    const before = bodyChildren()
    const { screen, root } = await renderCount({ value: 9, duration: 0 })
    const CountUp = await loaded(root)
    const element = counter(root)
    await screen.unmount()
    expectWidgetReleased(CountUp, element, before, root)
  })

  test('a widget that fails to start emits load-error and keeps the plain number', async () => {
    const CountUp = await loadCountUp()
    const reason = new Error('create failed')
    vi.spyOn(CountUp, 'getOrCreateInstance').mockImplementationOnce(() => {
      throw reason
    })
    const errors: unknown[] = []
    const { root } = await renderCount({
      value: 1234,
      duration: 0,
      'onLoad-error': (error: unknown) => errors.push(error),
    })
    await expect.poll(() => errors).toEqual([reason])
    expect(counter(root).textContent).toBe('1234')
  })
})
