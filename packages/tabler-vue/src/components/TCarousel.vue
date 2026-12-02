<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, useTemplateRef, watch, watchEffect } from 'vue'
import {
  carouselDirections,
  carouselIndicatorStyles,
  type CarouselDirection,
  type CarouselIndicators,
  type TCarouselSlide,
} from '../tokens/carousel.js'
import { useTablerVue } from '../config/inject.js'
import { format } from '../config/format.js'
import { afterTransition } from '../layer/transition.js'
import { cssUrl } from './css-url.js'

const props = withDefaults(
  defineProps<{
    slides: readonly TCarouselSlide[]
    label?: string | undefined
    controls?: boolean | undefined
    indicators?: CarouselIndicators | undefined
    indicatorsVertical?: boolean | undefined
    fade?: boolean | undefined
    captionBackground?: boolean | undefined
    dark?: boolean | undefined
    wrap?: boolean | undefined
    autoplay?: boolean | undefined
    interval?: number | undefined
  }>(),
  {
    label: undefined,
    controls: true,
    indicators: 'lines',
    indicatorsVertical: false,
    fade: false,
    captionBackground: false,
    dark: false,
    wrap: true,
    autoplay: false,
    interval: 5000,
  },
)
const model = defineModel<number>({ default: 0 })
const slots = defineSlots<{
  slide?: (props: { slide: TCarouselSlide; index: number; active: boolean }) => unknown
  caption?: (props: { slide: TCarouselSlide; index: number }) => unknown
}>()
const { locale } = useTablerVue()

const root = useTemplateRef<HTMLElement>('root')
const inner = useTemplateRef<HTMLElement>('inner')
const count = computed(() => props.slides.length)
const multiple = computed(() => count.value > 1)

function nearest(value: number): number {
  if (count.value === 0) return 0
  // NaN, or anything that rounds to it, shows the first slide; every other value, infinities included, the nearest one.
  const index = Math.round(value)
  return Number.isNaN(index) ? 0 : Math.min(count.value - 1, Math.max(0, index))
}

const current = ref(nearest(model.value))
const transition = ref<{ from: number; to: number; direction: CarouselDirection; moving: boolean } | null>(
  null,
)
let cancelTransition: (() => void) | undefined

watch([model, count], ([value]) => {
  if (!transition.value) current.value = nearest(value)
})

const reducedMotion = ref(false)
const mounted = ref(false)
let motionQuery: MediaQueryList | undefined
function onMotionChange(event: MediaQueryListEvent): void {
  reducedMotion.value = event.matches
}
onMounted(() => {
  motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)')
  reducedMotion.value = motionQuery.matches
  motionQuery.addEventListener('change', onMotionChange)
  mounted.value = true
})
let unmounted = false
// A function, so a check after an await reads the current value.
const isUnmounted = () => unmounted
onBeforeUnmount(() => {
  unmounted = true
  motionQuery?.removeEventListener('change', onMotionChange)
  cancelTransition?.()
})

async function go(target: number, direction: CarouselDirection): Promise<void> {
  if (transition.value || target === current.value || target < 0 || target >= count.value) return
  const from = current.value
  if (reducedMotion.value) {
    current.value = target
    model.value = target
    return
  }
  transition.value = { from, to: target, direction, moving: false }
  model.value = target
  await nextTick()
  const elements = [...(inner.value?.children ?? [])].filter((_, index) => index === from || index === target)
  // Read a layout value so the entering item starts from its offset position before both items move.
  for (const element of elements) element.getBoundingClientRect()
  transition.value = { from, to: target, direction, moving: true }
  await nextTick()
  // Unmounted meanwhile: a parent's leave transition may still show the slides, so start no timer for them.
  if (isUnmounted()) return
  cancelTransition = afterTransition(elements, () => {
    cancelTransition = undefined
    transition.value = null
    // The model or the slides may have changed while the slides moved: show what they say now.
    current.value = nearest(model.value)
  })
}

function next(): void {
  const last = count.value - 1
  if (current.value < last) void go(current.value + 1, 'next')
  else if (props.wrap) void go(0, 'next')
}
function previous(): void {
  if (current.value > 0) void go(current.value - 1, 'previous')
  else if (props.wrap) void go(count.value - 1, 'previous')
}
function show(index: number): void {
  if (Number.isInteger(index)) void go(index, index > current.value ? 'next' : 'previous')
}
defineExpose({ next, previous, show })
// Without wrap, the first and last slides end the controls.
const atStart = computed(() => !props.wrap && current.value === 0)
const atEnd = computed(() => !props.wrap && current.value === count.value - 1)

// Rotation: only on the client, with more than one slide, and never under reduced motion.
const stopped = ref(false)
const hovered = ref(false)
const focused = ref(false)
// Set by the rotation button's start: an explicit start overrides the hover and focus pause until both end.
const resumed = ref(false)
const rotates = computed(() => props.autoplay && multiple.value && mounted.value && !reducedMotion.value)
const playing = computed(() => rotates.value && !stopped.value)
const delay = computed(() => (Number.isFinite(props.interval) ? Math.max(1000, props.interval) : 5000))
watchEffect((onCleanup) => {
  if (!playing.value || (!resumed.value && (hovered.value || focused.value))) return
  const timer = setInterval(() => {
    // Without wrap, rotation ends on the last slide.
    if (atEnd.value) stopped.value = true
    else next()
  }, delay.value)
  onCleanup(() => {
    clearInterval(timer)
  })
})

function byUser(action: () => void): void {
  stopped.value = true
  action()
}
// An end control stays focusable (`aria-disabled`, never `disabled`, which drops focus), so a press there does nothing.
function press(ended: boolean, action: () => void): void {
  if (!ended) byUser(action)
}
function toggleRotation(): void {
  stopped.value = !stopped.value
  // Only a pause in force needs overriding: a start from outside leaves the next hover or focus pausing.
  resumed.value = !stopped.value && (hovered.value || focused.value)
}
function leave(): void {
  if (!hovered.value && !focused.value) resumed.value = false
}
function onKeydown(event: KeyboardEvent): void {
  if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return
  if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return
  const target = event.target
  if (
    target instanceof HTMLElement &&
    (target.isContentEditable || ['INPUT', 'SELECT', 'TEXTAREA'].includes(target.tagName))
  )
    return
  event.preventDefault()
  const rtl = root.value ? getComputedStyle(root.value).direction === 'rtl' : false
  byUser((event.key === 'ArrowRight') !== rtl ? next : previous)
}
function onFocusout(event: FocusEvent): void {
  const into = event.relatedTarget
  if (!(into instanceof Node) || !root.value?.contains(into)) {
    focused.value = false
    leave()
  }
}
function onPointerleave(): void {
  hovered.value = false
  leave()
}

// Each slide's classes beyond `carousel-item`: `active`, then the direction classes while a change runs.
const itemClasses = computed(() =>
  props.slides.map((_, index) => {
    const classes: string[] = []
    if (index === current.value) classes.push('active')
    const moving = transition.value
    if (moving) {
      const names = carouselDirections[moving.direction]
      if (index === moving.to) classes.push(names.enter)
      if (moving.moving && (index === moving.to || index === moving.from)) classes.push(names.move)
    }
    return classes
  }),
)
const text = (value: string | undefined): string | undefined =>
  typeof value === 'string' && value.trim() ? value : undefined
const hasCaption = (slide: TCarouselSlide) => !!slots.caption || !!text(slide.title) || !!text(slide.caption)
const indicatorClass = computed(() => [
  Object.hasOwn(carouselIndicatorStyles, props.indicators) ? carouselIndicatorStyles[props.indicators] : '',
  props.indicatorsVertical ? 'carousel-indicators-vertical' : '',
])
const showIndicators = computed(() => multiple.value && props.indicators !== 'none')
function thumbStyle(slide: TCarouselSlide): { backgroundImage: string } | undefined {
  if (props.indicators !== 'thumb') return undefined
  const url = text(slide.thumbnail) ?? text(slide.src)
  return url ? { backgroundImage: cssUrl(url) } : undefined
}
const name = computed(() => text(props.label) ?? locale.value.carousel)
</script>

<template>
  <section
    ref="root"
    class="carousel"
    :class="{ 'carousel-fade': fade, 'carousel-dark': dark }"
    aria-roledescription="carousel"
    :aria-label="name"
    @keydown="onKeydown"
    @pointerenter="hovered = true"
    @pointerleave="onPointerleave"
    @focusin="focused = true"
    @focusout="onFocusout"
  >
    <button
      v-if="rotates"
      type="button"
      class="btn btn-sm position-absolute top-0 end-0 m-2 z-3"
      :aria-label="playing ? locale.pauseSlides : locale.playSlides"
      @click="toggleRotation"
    >
      <span aria-hidden="true">{{ playing ? '❚❚︎' : '▶︎' }}</span>
    </button>
    <div v-if="showIndicators" class="carousel-indicators" :class="indicatorClass">
      <button
        v-for="(slide, index) in slides"
        :key="index"
        type="button"
        data-target=""
        :class="{ active: index === current }"
        :style="thumbStyle(slide)"
        :aria-label="format(locale.showSlide, { index: index + 1 })"
        :aria-current="index === current ? 'true' : undefined"
        @click="byUser(() => show(index))"
      ></button>
    </div>
    <div ref="inner" class="carousel-inner" :aria-live="playing ? 'off' : 'polite'">
      <div
        v-for="(slide, index) in slides"
        :key="index"
        class="carousel-item"
        :class="itemClasses[index]"
        role="group"
        aria-roledescription="slide"
        :aria-label="format(locale.slideLabel, { index: index + 1, total: count })"
      >
        <slot name="slide" :slide="slide" :index="index" :active="index === current">
          <img v-if="text(slide.src)" class="d-block w-100" :src="slide.src" :alt="slide.alt ?? ''" />
        </slot>
        <div
          v-if="hasCaption(slide)"
          class="carousel-caption"
          :class="{ 'carousel-caption-background': captionBackground }"
        >
          <slot name="caption" :slide="slide" :index="index">
            <strong v-if="text(slide.title)" class="d-block">{{ slide.title }}</strong>
            <span v-if="text(slide.caption)">{{ slide.caption }}</span>
          </slot>
        </div>
      </div>
    </div>
    <template v-if="controls && multiple">
      <button
        type="button"
        class="carousel-control-prev"
        :aria-disabled="atStart ? 'true' : undefined"
        @click="press(atStart, previous)"
      >
        <!-- The icon dims, never the button: the button's own opacity change is Tabler's only focus cue. -->
        <span class="carousel-control-prev-icon" :class="{ 'opacity-25': atStart }" aria-hidden="true"></span>
        <span class="visually-hidden">{{ locale.previous }}</span>
      </button>
      <button
        type="button"
        class="carousel-control-next"
        :aria-disabled="atEnd ? 'true' : undefined"
        @click="press(atEnd, next)"
      >
        <span class="carousel-control-next-icon" :class="{ 'opacity-25': atEnd }" aria-hidden="true"></span>
        <span class="visually-hidden">{{ locale.next }}</span>
      </button>
    </template>
  </section>
</template>
