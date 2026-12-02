import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { cleanup, render } from 'vitest-browser-vue'
import { cdp } from 'vitest/browser'
import { h, nextTick, ref, Transition } from 'vue'
import { TCarousel, type CarouselIndicators, type TCarouselSlide } from '../src/index'
import { expectNoAxeViolations } from './support/axe'
import { expectClassContract } from './support/class-contract'

const image = (fill: string) =>
  `data:image/svg+xml,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="400" height="200"><rect width="400" height="200" fill="${fill}"/></svg>`,
  )}`
const slides: TCarouselSlide[] = [
  { src: image('#206bc4'), alt: 'Blue field', title: 'First', caption: 'The first slide' },
  { src: image('#2fb344'), alt: 'Green field', title: 'Second' },
  { src: image('#d63939'), alt: 'Red field', thumbnail: image('#000000') },
]

function element(root: ParentNode, selector: string): HTMLElement {
  const found = root.querySelector<HTMLElement>(selector)
  if (!found) throw new Error(`Missing ${selector}`)
  return found
}
function at<T>(list: readonly T[], index: number): T {
  const found = list[index]
  if (found === undefined) throw new Error(`Missing item ${String(index)}`)
  return found
}
const items = (root: ParentNode) => [...root.querySelectorAll<HTMLElement>('.carousel-item')]
const item = (root: ParentNode, index: number) => at(items(root), index)
const activeIndex = (root: ParentNode) => items(root).findIndex((slide) => slide.classList.contains('active'))
const button = (root: ParentNode, selector: string) => element(root, selector) as HTMLButtonElement
const indicatorButtons = (root: ParentNode) => [
  ...root.querySelectorAll<HTMLButtonElement>('.carousel-indicators > button'),
]
type CarouselProps = InstanceType<typeof TCarousel>['$props']
// Polling and axe need real timers, so the fake-timer specs settle Vue's queue directly.
async function settle(): Promise<void> {
  for (let tick = 0; tick < 4; tick++) await nextTick()
}

let instant: HTMLStyleElement | undefined
function motion(duration: string): void {
  instant?.remove()
  instant = document.createElement('style')
  instant.textContent = `.carousel-item { transition-duration: ${duration} !important; }`
  document.head.append(instant)
}

describe.each(['light', 'dark'])('%s carousel', (theme) => {
  beforeEach(() => {
    document.documentElement.setAttribute('data-bs-theme', theme)
    motion('0s')
  })
  afterEach(() => {
    cleanup()
    vi.useRealTimers()
    instant?.remove()
    instant = undefined
    document.documentElement.removeAttribute('data-bs-theme')
  })

  test('renders Tabler markup with carousel and slide semantics', async () => {
    const screen = await render(TCarousel, { props: { slides } })
    const root = element(screen.container, 'section.carousel')
    expect(root.className).toBe('carousel')
    expect(root.getAttribute('aria-roledescription')).toBe('carousel')
    expect(root.getAttribute('aria-label')).toBe('Carousel')
    expect(element(root, '.carousel-inner').getAttribute('aria-live')).toBe('polite')
    expect(
      items(root).map((item) => [
        item.getAttribute('role'),
        item.getAttribute('aria-roledescription'),
        item.getAttribute('aria-label'),
      ]),
    ).toEqual([
      ['group', 'slide', '1 of 3'],
      ['group', 'slide', '2 of 3'],
      ['group', 'slide', '3 of 3'],
    ])
    expect(items(root).map((item) => item.className)).toEqual([
      'carousel-item active',
      'carousel-item',
      'carousel-item',
    ])
    const img = element(item(root, 0), 'img') as HTMLImageElement
    expect(img.className).toBe('d-block w-100')
    expect(img.alt).toBe('Blue field')
    expect(element(item(root, 0), '.carousel-caption strong.d-block').textContent).toBe('First')
    expect(element(item(root, 0), '.carousel-caption span').textContent).toBe('The first slide')
    expect(item(root, 2).querySelector('.carousel-caption')).toBeNull()
    const prev = button(root, 'button.carousel-control-prev')
    expect(prev.type).toBe('button')
    expect(element(prev, 'span.carousel-control-prev-icon').getAttribute('aria-hidden')).toBe('true')
    expect(element(prev, 'span.visually-hidden').textContent).toBe('Previous')
    expect(element(root, 'button.carousel-control-next span.visually-hidden').textContent).toBe('Next')
    const dots = indicatorButtons(root)
    expect(element(root, '.carousel-indicators').className).toBe('carousel-indicators')
    expect(
      dots.map((dot) => [
        dot.type,
        dot.getAttribute('data-target'),
        dot.getAttribute('aria-label'),
        dot.getAttribute('aria-current'),
        dot.className,
      ]),
    ).toEqual([
      ['button', '', 'Show slide 1', 'true', 'active'],
      ['button', '', 'Show slide 2', null, ''],
      ['button', '', 'Show slide 3', null, ''],
    ])
    expect(root.querySelector('.btn')).toBeNull()
    expect(getComputedStyle(item(root, 1)).display).toBe('none')
    expectClassContract(screen.container)
    await expectNoAxeViolations(screen.container)
  })

  test('v-model moves both ways and out-of-range values show the nearest slide without writing back', async () => {
    const updates: number[] = []
    const model = ref(0)
    // A parent that applies each update, as `v-model` does.
    const screen = await render({
      render: () =>
        h(TCarousel, {
          slides,
          modelValue: model.value,
          'onUpdate:modelValue': (value: number) => {
            updates.push(value)
            model.value = value
          },
        }),
    })
    const rerender = async ({ modelValue }: { modelValue: number }) => {
      model.value = modelValue
      await nextTick()
    }
    const root = screen.container
    button(root, '.carousel-control-next').click()
    await expect.poll(() => activeIndex(root)).toBe(1)
    expect(updates).toEqual([1])
    await rerender({ modelValue: 2 })
    await expect.poll(() => activeIndex(root)).toBe(2)
    for (const [value, shown] of [
      [7, 2],
      [-3, 0],
      [1.4, 1],
      [0.6, 1],
      [Number.NaN, 0],
      [Number.POSITIVE_INFINITY, 2],
      [Number.NEGATIVE_INFINITY, 0],
      ['abc' as unknown as number, 0],
    ] as const) {
      await rerender({ modelValue: value })
      await expect.poll(() => activeIndex(root)).toBe(shown)
    }
    expect(updates).toEqual([1])
    button(root, '.carousel-indicators > button:nth-child(3)').click()
    await expect.poll(() => activeIndex(root)).toBe(2)
    expect(updates).toEqual([1, 2])
    expect(element(root, '.carousel-indicators > button:nth-child(3)').getAttribute('aria-current')).toBe(
      'true',
    )
  })

  test('wraps by default and marks the end controls disabled without wrap, keeping focus', async () => {
    const updates: number[] = []
    const props: CarouselProps = { slides, 'onUpdate:modelValue': (value: number) => updates.push(value) }
    const screen = await render(TCarousel, { props })
    const root = screen.container
    const prev = () => button(root, '.carousel-control-prev')
    const next = () => button(root, '.carousel-control-next')
    // The icon dims, never the button, whose own opacity change is its only focus cue.
    const state = (control: HTMLButtonElement) => [
      control.className,
      control.getAttribute('aria-disabled'),
      control.disabled,
      element(control, 'span[aria-hidden="true"]').className,
    ]
    prev().click()
    await expect.poll(() => activeIndex(root)).toBe(2)
    next().click()
    await expect.poll(() => activeIndex(root)).toBe(0)
    expect(state(prev())).toEqual(['carousel-control-prev', null, false, 'carousel-control-prev-icon'])
    await screen.rerender({ wrap: false })
    expect(state(prev())).toEqual([
      'carousel-control-prev',
      'true',
      false,
      'carousel-control-prev-icon opacity-25',
    ])
    expect(state(next())).toEqual(['carousel-control-next', null, false, 'carousel-control-next-icon'])
    expectClassContract(root)
    await expectNoAxeViolations(root)
    prev().click()
    await nextTick()
    expect(activeIndex(root)).toBe(0)
    next().focus()
    next().click()
    await expect.poll(() => activeIndex(root)).toBe(1)
    next().click()
    await expect.poll(() => activeIndex(root)).toBe(2)
    // The pressed control stays focused when it reaches the end, and a further press does nothing.
    expect(document.activeElement).toBe(next())
    expect(state(next())).toEqual([
      'carousel-control-next',
      'true',
      false,
      'carousel-control-next-icon opacity-25',
    ])
    // Tabler's focus cue on the button still applies.
    await expect.poll(() => getComputedStyle(next()).opacity).toBe('0.9')
    expect(getComputedStyle(element(next(), 'span[aria-hidden="true"]')).opacity).toBe('0.25')
    expect(state(prev())).toEqual(['carousel-control-prev', null, false, 'carousel-control-prev-icon'])
    next().click()
    await nextTick()
    expect(activeIndex(root)).toBe(2)
    expect(updates).toEqual([2, 0, 1, 2])
    expectClassContract(root)
    await expectNoAxeViolations(root)
  })

  test('a press on an end control leaves rotation running', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval'] })
    const screen = await render(TCarousel, { props: { slides, autoplay: true, wrap: false } })
    const root = element(screen.container, '.carousel')
    button(root, '.carousel-control-prev').click()
    await settle()
    expect(button(root, ':scope > button.btn').getAttribute('aria-label')).toBe('Stop slide rotation')
    vi.advanceTimersByTime(5000)
    await settle()
    expect(activeIndex(root)).toBe(1)
  })

  test('slides with Bootstrap classes in order and ignores a request mid-transition', async () => {
    motion('300ms')
    const updates: number[] = []
    const screen = await render(TCarousel, {
      props: { slides, 'onUpdate:modelValue': (value: number) => updates.push(value) },
    })
    const root = screen.container
    const seen: string[] = []
    const observer = new MutationObserver(() => seen.push(item(root, 1).className))
    observer.observe(item(root, 1), { attributes: true, attributeFilter: ['class'] })
    button(root, '.carousel-control-next').click()
    await expect
      .poll(() => item(root, 1).className)
      .toBe('carousel-item carousel-item-next carousel-item-start')
    // The entering item takes its offset first, so the move between the two classes animates.
    expect(seen.slice(0, 2)).toEqual([
      'carousel-item carousel-item-next',
      'carousel-item carousel-item-next carousel-item-start',
    ])
    observer.disconnect()
    expect(item(root, 0).className).toBe('carousel-item active carousel-item-start')
    expectClassContract(root)
    button(root, '.carousel-control-next').click()
    button(root, '.carousel-control-prev').click()
    await expect
      .poll(() => items(root).map((item) => item.className))
      .toEqual(['carousel-item', 'carousel-item active', 'carousel-item'])
    expect(updates).toEqual([1])
    button(root, '.carousel-control-prev').click()
    await expect
      .poll(() => item(root, 0).className)
      .toBe('carousel-item carousel-item-prev carousel-item-end')
    expect(item(root, 1).className).toBe('carousel-item active carousel-item-end')
    await expect.poll(() => activeIndex(root)).toBe(0)
    expectClassContract(root)
  })

  test('reduced motion finishes a change at once', async () => {
    // The forced duration outranks Bootstrap's own reduced-motion rule, so only the component's branch is instant.
    motion('600ms')
    const session = cdp()
    await session.send('Emulation.setEmulatedMedia', {
      features: [{ name: 'prefers-reduced-motion', value: 'reduce' }],
    })
    try {
      const screen = await render(TCarousel, { props: { slides } })
      button(screen.container, '.carousel-control-next').click()
      await nextTick()
      await nextTick()
      expect(items(screen.container).map((item) => item.className)).toEqual([
        'carousel-item',
        'carousel-item active',
        'carousel-item',
      ])
      expectClassContract(screen.container)
    } finally {
      await session.send('Emulation.setEmulatedMedia', { features: [] })
    }
  })

  test('style props map to literal classes', async () => {
    const screen = await render(TCarousel, {
      props: { slides, fade: true, dark: true, captionBackground: true },
    })
    const root = element(screen.container, '.carousel')
    expect(root.className).toBe('carousel carousel-fade carousel-dark')
    expect(element(root, '.carousel-caption').className).toBe('carousel-caption carousel-caption-background')
    button(root, '.carousel-control-next').click()
    await expect.poll(() => activeIndex(root)).toBe(1)
    expectClassContract(screen.container)
    await expectNoAxeViolations(screen.container)
  })

  test('indicator styles, vertical, and thumbnails escaped into the background', async () => {
    const styled: [CarouselIndicators, string, string][] = [
      ['lines', 'carousel-indicators', 'carousel-indicators carousel-indicators-vertical'],
      [
        'dot',
        'carousel-indicators carousel-indicators-dot',
        'carousel-indicators carousel-indicators-dot carousel-indicators-vertical',
      ],
      [
        'thumb',
        'carousel-indicators carousel-indicators-thumb',
        'carousel-indicators carousel-indicators-thumb carousel-indicators-vertical',
      ],
    ]
    const props: CarouselProps = { slides }
    const screen = await render(TCarousel, { props })
    const root = screen.container
    for (const [indicators, classes, vertical] of styled) {
      await screen.rerender({ indicators, indicatorsVertical: false })
      expect(element(root, '.carousel-indicators').className).toBe(classes)
      await screen.rerender({ indicatorsVertical: true })
      expect(element(root, '.carousel-indicators').className).toBe(vertical)
      expectClassContract(root)
    }
    await screen.rerender({ indicators: 'lines', indicatorsVertical: false })
    for (const dot of indicatorButtons(root)) expect(dot.style.backgroundImage).toBe('')
    await screen.rerender({ indicators: 'unknown' as CarouselIndicators, indicatorsVertical: false })
    expect(element(root, '.carousel-indicators').className).toBe('carousel-indicators')
    await screen.rerender({ indicators: 'thumb' })
    const thumbs = indicatorButtons(root)
    expect(at(thumbs, 0).style.backgroundImage).toContain('data:image/svg+xml')
    expect(at(thumbs, 2).style.backgroundImage).toContain(encodeURIComponent('#000000'))
    expectClassContract(root)
    await expectNoAxeViolations(root)
    await screen.rerender({ indicators: 'dot', indicatorsVertical: true })
    await expectNoAxeViolations(root)
    await screen.rerender({ indicators: 'thumb', indicatorsVertical: false })
    await screen.rerender({ slides: [{ title: 'Text only' }, { src: '/photos/a b.png' }] })
    expect(at(indicatorButtons(root), 1).style.backgroundImage).toBe('url("/photos/a b.png")')
    await screen.rerender({ slides: [{ title: 'Text only' }, { src: 'x") ; color: red; ("' }] })
    const plain = indicatorButtons(root)
    expect(at(plain, 0).style.backgroundImage).toBe('')
    expect(at(plain, 1).style.color).toBe('')
    await screen.rerender({ indicators: 'none' })
    expect(root.querySelector('.carousel-indicators')).toBeNull()
  })

  test('one slide renders no controls, indicators or rotation', async () => {
    const screen = await render(TCarousel, { props: { slides: slides.slice(0, 1), autoplay: true } })
    const root = screen.container
    expect(
      root.querySelector('.carousel-control-prev, .carousel-control-next, .carousel-indicators, .btn'),
    ).toBeNull()
    expect(element(root, '.carousel-item').className).toBe('carousel-item active')
    await screen.rerender({ slides: [] })
    expect(items(root)).toEqual([])
    await expectNoAxeViolations(root)
  })

  test('slots replace slide content and captions', async () => {
    const screen = await render(TCarousel, {
      props: { slides },
      slots: {
        slide: ({ slide, index, active }: { slide: TCarouselSlide; index: number; active: boolean }) =>
          h('p', { class: 'mb-0' }, `${String(index)}:${slide.alt ?? ''}:${String(active)}`),
        caption: ({ index }: { slide: TCarouselSlide; index: number }) => h('em', `Caption ${String(index)}`),
      },
    })
    const root = screen.container
    expect(items(root).map((item) => element(item, 'p').textContent)).toEqual([
      '0:Blue field:true',
      '1:Green field:false',
      '2:Red field:false',
    ])
    expect(root.querySelector('.carousel-item img')).toBeNull()
    expect(items(root).map((item) => element(item, '.carousel-caption em').textContent)).toEqual([
      'Caption 0',
      'Caption 1',
      'Caption 2',
    ])
  })

  test('arrow keys move inside the carousel, swap in RTL, and are ignored from fields', async () => {
    const screen = await render(TCarousel, {
      props: { slides },
      slots: {
        caption: ({ index }: { slide: TCarouselSlide; index: number }) =>
          h('input', { 'aria-label': `Note ${String(index)}` }),
      },
    })
    const root = element(screen.container, '.carousel')
    const key = (target: Element, name: string) =>
      target.dispatchEvent(new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true }))
    key(button(root, '.carousel-control-next'), 'ArrowRight')
    await expect.poll(() => activeIndex(root)).toBe(1)
    key(root, 'ArrowLeft')
    await expect.poll(() => activeIndex(root)).toBe(0)
    key(element(item(root, 0), 'input'), 'ArrowRight')
    await nextTick()
    expect(activeIndex(root)).toBe(0)
    key(root, 'Enter')
    await nextTick()
    expect(activeIndex(root)).toBe(0)
    const wrapper = root.parentElement
    if (!wrapper) throw new Error('Missing wrapper')
    wrapper.setAttribute('dir', 'rtl')
    key(root, 'ArrowRight')
    await expect.poll(() => activeIndex(root)).toBe(2)
    wrapper.removeAttribute('dir')
  })

  test('autoplay rotates, pauses on hover and focus, and stops on interaction until resumed', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval'] })
    const screen = await render(TCarousel, { props: { slides, autoplay: true, interval: 10 } })
    const root = element(screen.container, '.carousel')
    const rotation = button(root, ':scope > button.btn')
    expect(root.firstElementChild).toBe(rotation)
    expect(rotation.className).toBe('btn btn-sm position-absolute top-0 end-0 m-2 z-3')
    expect(rotation.getAttribute('aria-label')).toBe('Stop slide rotation')
    expect(element(root, '.carousel-inner').getAttribute('aria-live')).toBe('off')
    vi.advanceTimersByTime(999)
    await settle()
    expect(activeIndex(root)).toBe(0)
    vi.advanceTimersByTime(1)
    await settle()
    expect(activeIndex(root)).toBe(1)
    root.dispatchEvent(new PointerEvent('pointerenter'))
    await nextTick()
    vi.advanceTimersByTime(3000)
    await settle()
    expect(activeIndex(root)).toBe(1)
    root.dispatchEvent(new PointerEvent('pointerleave'))
    await nextTick()
    vi.advanceTimersByTime(1000)
    await settle()
    expect(activeIndex(root)).toBe(2)
    root.dispatchEvent(new FocusEvent('focusin'))
    await nextTick()
    vi.advanceTimersByTime(3000)
    await settle()
    expect(activeIndex(root)).toBe(2)
    root.dispatchEvent(new FocusEvent('focusout'))
    await nextTick()
    vi.advanceTimersByTime(1000)
    await settle()
    expect(activeIndex(root)).toBe(0)
    rotation.click()
    await nextTick()
    expect(rotation.getAttribute('aria-label')).toBe('Start slide rotation')
    expect(element(root, '.carousel-inner').getAttribute('aria-live')).toBe('polite')
    vi.advanceTimersByTime(5000)
    await settle()
    expect(activeIndex(root)).toBe(0)
    rotation.click()
    await nextTick()
    vi.advanceTimersByTime(1000)
    await settle()
    expect(activeIndex(root)).toBe(1)
    button(root, '.carousel-control-next').click()
    await settle()
    expect(activeIndex(root)).toBe(2)
    vi.advanceTimersByTime(5000)
    await settle()
    expect(activeIndex(root)).toBe(2)
    expect(rotation.getAttribute('aria-label')).toBe('Start slide rotation')
    expectClassContract(screen.container)
    await screen.unmount()
    expect(vi.getTimerCount()).toBe(0)
  })

  test('the rotation button passes axe in both states', async () => {
    const screen = await render(TCarousel, { props: { slides, autoplay: true } })
    await expectNoAxeViolations(screen.container)
    button(screen.container, '.carousel > button.btn').click()
    await expect
      .poll(() => button(screen.container, '.carousel > button.btn').getAttribute('aria-label'))
      .toBe('Start slide rotation')
    expectClassContract(screen.container)
    await expectNoAxeViolations(screen.container)
  })

  test('reduced motion never autoplays', async () => {
    const session = cdp()
    await session.send('Emulation.setEmulatedMedia', {
      features: [{ name: 'prefers-reduced-motion', value: 'reduce' }],
    })
    try {
      vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval'] })
      const screen = await render(TCarousel, { props: { slides, autoplay: true } })
      expect(screen.container.querySelector('.btn')).toBeNull()
      expect(element(screen.container, '.carousel-inner').getAttribute('aria-live')).toBe('polite')
      vi.advanceTimersByTime(20000)
      await nextTick()
      expect(activeIndex(screen.container)).toBe(0)
      expect(vi.getTimerCount()).toBe(0)
    } finally {
      await session.send('Emulation.setEmulatedMedia', { features: [] })
    }
  })

  test('a model or slides change during a transition is shown once it ends', async () => {
    motion('200ms')
    const props: CarouselProps = { slides, modelValue: 0 }
    const screen = await render(TCarousel, { props })
    const root = screen.container
    button(root, '.carousel-control-next').click()
    await expect.poll(() => item(root, 1).className).toContain('carousel-item-start')
    await screen.rerender({ modelValue: 2 })
    await expect.poll(() => activeIndex(root)).toBe(2)
    button(root, '.carousel-control-prev').click()
    await expect.poll(() => item(root, 1).className).toContain('carousel-item-end')
    await screen.rerender({ slides: slides.slice(0, 1) })
    await expect.poll(() => activeIndex(root)).toBe(0)
    expect(items(root)).toHaveLength(1)
  })

  test('an explicit start overrides the hover and focus pause until both end', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval'] })
    const screen = await render(TCarousel, { props: { slides, autoplay: true } })
    const root = element(screen.container, '.carousel')
    const rotation = button(root, ':scope > button.btn')
    rotation.click()
    root.dispatchEvent(new PointerEvent('pointerenter'))
    root.dispatchEvent(new FocusEvent('focusin'))
    await nextTick()
    rotation.click()
    await nextTick()
    expect(rotation.getAttribute('aria-label')).toBe('Stop slide rotation')
    vi.advanceTimersByTime(5000)
    await settle()
    expect(activeIndex(root)).toBe(1)
    root.dispatchEvent(new PointerEvent('pointerleave'))
    await nextTick()
    vi.advanceTimersByTime(5000)
    await settle()
    expect(activeIndex(root)).toBe(2)
    root.dispatchEvent(new FocusEvent('focusout', { relatedTarget: null }))
    root.dispatchEvent(new PointerEvent('pointerenter'))
    await nextTick()
    vi.advanceTimersByTime(10000)
    await settle()
    expect(activeIndex(root)).toBe(2)
  })

  test('a start with neither pointer nor focus inside leaves the next hover pausing', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval'] })
    const screen = await render(TCarousel, { props: { slides, autoplay: true } })
    const root = element(screen.container, '.carousel')
    const rotation = button(root, ':scope > button.btn')
    rotation.click()
    rotation.click()
    await nextTick()
    expect(rotation.getAttribute('aria-label')).toBe('Stop slide rotation')
    root.dispatchEvent(new PointerEvent('pointerenter'))
    await nextTick()
    vi.advanceTimersByTime(10000)
    await settle()
    expect(activeIndex(root)).toBe(0)
  })

  test('focus moving inside the carousel keeps rotation paused', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval'] })
    const screen = await render(TCarousel, { props: { slides, autoplay: true } })
    const root = element(screen.container, '.carousel')
    root.dispatchEvent(new FocusEvent('focusin'))
    root.dispatchEvent(new FocusEvent('focusout', { relatedTarget: button(root, '.carousel-control-next') }))
    await nextTick()
    vi.advanceTimersByTime(10000)
    await settle()
    expect(activeIndex(root)).toBe(0)
  })

  test('an indicator press or an arrow key stops rotation', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval'] })
    for (const act of [
      (root: HTMLElement) => {
        button(root, '.carousel-indicators > button:nth-child(2)').click()
      },
      (root: HTMLElement) => {
        root.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }))
      },
    ]) {
      const screen = await render(TCarousel, { props: { slides, autoplay: true } })
      const root = element(screen.container, '.carousel')
      act(root)
      await settle()
      expect(button(root, ':scope > button.btn').getAttribute('aria-label')).toBe('Start slide rotation')
      vi.advanceTimersByTime(10000)
      await settle()
      expect(activeIndex(root)).toBe(1)
      await screen.unmount()
    }
  })

  test('modified or already handled arrow keys and other fields are left alone', async () => {
    const updates: number[] = []
    const screen = await render(TCarousel, {
      props: { slides, 'onUpdate:modelValue': (value: number) => updates.push(value) },
      slots: {
        caption: () => [h('textarea', { 'aria-label': 'Note' }), h('select', { 'aria-label': 'Pick' })],
      },
    })
    const root = element(screen.container, '.carousel')
    for (const init of [{ altKey: true }, { ctrlKey: true }, { metaKey: true }, { shiftKey: true }]) {
      const event = new KeyboardEvent('keydown', {
        key: 'ArrowRight',
        bubbles: true,
        cancelable: true,
        ...init,
      })
      root.dispatchEvent(event)
      expect(event.defaultPrevented).toBe(false)
    }
    const handled = new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true, cancelable: true })
    handled.preventDefault()
    root.dispatchEvent(handled)
    for (const field of ['textarea', 'select'])
      element(item(root, 0), field).dispatchEvent(
        new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true, cancelable: true }),
      )
    await nextTick()
    // A change writes the model at once, so no update means no key started one.
    expect(updates).toEqual([])
    expect(activeIndex(root)).toBe(0)
    const plain = new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true, cancelable: true })
    root.dispatchEvent(plain)
    expect(plain.defaultPrevented).toBe(true)
    await expect.poll(() => activeIndex(root)).toBe(1)
  })

  test('rotation without wrap stops on the last slide', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval'] })
    const screen = await render(TCarousel, { props: { slides, autoplay: true, wrap: false } })
    const root = element(screen.container, '.carousel')
    for (const shown of [1, 2, 2]) {
      vi.advanceTimersByTime(5000)
      await settle()
      expect(activeIndex(root)).toBe(shown)
    }
    expect(button(root, ':scope > button.btn').getAttribute('aria-label')).toBe('Start slide rotation')
    expect(element(root, '.carousel-inner').getAttribute('aria-live')).toBe('polite')
  })

  test('unmounting while rotating or mid-transition leaves no timers', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval'] })
    const rotating = await render(TCarousel, { props: { slides, autoplay: true } })
    expect(vi.getTimerCount()).toBe(1)
    await rotating.unmount()
    expect(vi.getTimerCount()).toBe(0)
    motion('300ms')
    const moving = await render(TCarousel, { props: { slides } })
    button(moving.container, '.carousel-control-next').click()
    await settle()
    expect(vi.getTimerCount()).toBe(1)
    await moving.unmount()
    expect(vi.getTimerCount()).toBe(0)
  })

  test('unmounting between transition steps starts no timer while a parent leave keeps the slides shown', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
    motion('300ms')
    const shown = ref(true)
    const screen = await render({
      render: () => h(Transition, null, () => (shown.value ? h(TCarousel, { slides }) : null)),
    })
    const entering = item(screen.container, 1)
    button(screen.container, '.carousel-control-next').click()
    await nextTick()
    shown.value = false
    await settle()
    // The parent's leave transition keeps the slides in the page after the carousel unmounts.
    expect(entering.isConnected).toBe(true)
    expect(vi.getTimerCount()).toBe(0)
  })

  test('exposes next, previous and show, and takes a custom label', async () => {
    const carousel = ref<{ next: () => void; previous: () => void; show: (index: number) => void } | null>(
      null,
    )
    const screen = await render({
      render: () => h(TCarousel, { ref: carousel, slides, label: 'Product photos' }),
    })
    const root = screen.container
    expect(element(root, '.carousel').getAttribute('aria-label')).toBe('Product photos')
    if (!carousel.value) throw new Error('Missing exposed instance')
    const exposed = carousel.value
    exposed.next()
    await expect.poll(() => activeIndex(root)).toBe(1)
    exposed.show(0)
    await expect.poll(() => activeIndex(root)).toBe(0)
    exposed.previous()
    await expect.poll(() => activeIndex(root)).toBe(2)
    exposed.show(9)
    await nextTick()
    expect(activeIndex(root)).toBe(2)
  })
})
