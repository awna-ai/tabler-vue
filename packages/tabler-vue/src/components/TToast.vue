<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { useTablerVue } from '../config/inject.js'
import { afterTransition } from '../layer/transition.js'
import type { TablerColor } from '../tokens/colors.js'
import { toastColors } from '../tokens/toast.js'
import type { ToastIntent } from '../toast/inject.js'

const open = defineModel<boolean>('open', { default: false })
const props = withDefaults(
  defineProps<{
    title?: string | undefined
    meta?: string | undefined
    message?: string | undefined
    color?: TablerColor | undefined
    intent?: ToastIntent
    autohide?: boolean
    delay?: number
    dismissible?: boolean
  }>(),
  {
    title: undefined,
    meta: undefined,
    message: undefined,
    color: undefined,
    intent: 'status',
    autohide: true,
    delay: 5000,
    dismissible: true,
  },
)
const emit = defineEmits<{ closed: [] }>()
const slots = defineSlots<{ header?(): unknown; default?(): unknown }>()
const { locale } = useTablerVue()

const hasHeader = computed(() => Boolean(props.title) || slots.header !== undefined)
const colorClass = computed(() =>
  props.color !== undefined && Object.hasOwn(toastColors, props.color) ? toastColors[props.color] : undefined,
)
// setTimeout wraps above 2^31 - 1 ms and would fire at once.
const longestDelay = 2 ** 31 - 1
const hideAfter = computed(() =>
  Math.min(longestDelay, Math.max(1000, Number.isFinite(props.delay) ? props.delay : 5000)),
)

const hovered = ref(false)
const focused = ref(false)
// A leaving toast stays under the pointer, so a second press lands on it rather than the page behind.
let leaving = false
let timer: ReturnType<typeof setTimeout> | undefined
let origin: HTMLElement | SVGElement | null = null

function stopTimer() {
  clearTimeout(timer)
  timer = undefined
}

function close() {
  open.value = false
}

// Bootstrap restarts the full delay once the pointer and focus have both left.
watch(
  [open, () => props.autohide, hideAfter, hovered, focused],
  () => {
    stopTimer()
    if (typeof document === 'undefined' || !open.value || !props.autohide || hovered.value || focused.value)
      return
    timer = setTimeout(close, hideAfter.value)
  },
  { immediate: true },
)
onBeforeUnmount(stopTimer)

function focusIn(event: FocusEvent) {
  if (leaving) return
  const toast = event.currentTarget as HTMLElement
  const from = event.relatedTarget
  if (!focused.value && (from instanceof HTMLElement || from instanceof SVGElement) && !toast.contains(from))
    origin = from
  focused.value = true
}

function focusOut(event: FocusEvent) {
  const toast = event.currentTarget as HTMLElement
  if (!(event.relatedTarget instanceof Node && toast.contains(event.relatedTarget))) focused.value = false
}

function escape(event: KeyboardEvent) {
  if (!props.dismissible || event.defaultPrevented) return
  event.preventDefault()
  close()
}

let cancelWait = () => {}
function wait(element: Element, done: () => void) {
  cancelWait()
  cancelWait = afterTransition([element], () => {
    cancelWait = () => {}
    done()
  })
}

function reflow(element: Element): number {
  return (element as HTMLElement).offsetHeight
}

function enter(element: Element, done: () => void) {
  leaving = false
  element.classList.add('showing')
  void reflow(element)
  element.classList.remove('showing')
  wait(element, done)
}

function leave(element: Element, done: () => void) {
  const toast = element as HTMLElement
  const active = document.activeElement
  if ((active instanceof HTMLElement || active instanceof SVGElement) && toast.contains(active)) {
    if (origin?.isConnected) origin.focus({ preventScroll: true })
    // An origin that cannot take focus (disabled, hidden) leaves it here, so drop it.
    if (toast.contains(document.activeElement)) active.blur()
  }
  origin = null
  leaving = true
  hovered.value = false
  focused.value = false
  toast.classList.add('showing')
  wait(element, done)
}

function cancelled() {
  cancelWait()
  cancelWait = () => {}
}
onBeforeUnmount(cancelled)
</script>

<template>
  <Transition
    :css="false"
    appear
    @enter="enter"
    @leave="leave"
    @after-leave="!open && emit('closed')"
    @enter-cancelled="cancelled"
    @leave-cancelled="cancelled"
  >
    <div
      v-if="open"
      class="toast fade show"
      :class="colorClass"
      :role="intent === 'alert' ? 'alert' : 'status'"
      :aria-live="intent === 'alert' ? 'assertive' : 'polite'"
      aria-atomic="true"
      @pointerenter="hovered = !leaving"
      @pointerleave="hovered = false"
      @focusin="focusIn"
      @focusout="focusOut"
      @keydown.esc="escape"
    >
      <template v-if="hasHeader">
        <div class="toast-header">
          <strong class="me-auto"
            ><slot name="header">{{ title }}</slot></strong
          >
          <small v-if="meta">{{ meta }}</small>
          <button
            v-if="dismissible"
            type="button"
            class="btn-close"
            :aria-label="locale.close"
            @click="close"
          />
        </div>
        <div class="toast-body">
          <slot>{{ message }}</slot>
        </div>
      </template>
      <div v-else-if="dismissible" class="d-flex">
        <div class="toast-body">
          <slot>{{ message }}</slot>
        </div>
        <button type="button" class="btn-close me-2 m-auto" :aria-label="locale.close" @click="close" />
      </div>
      <div v-else class="toast-body">
        <slot>{{ message }}</slot>
      </div>
    </div>
  </Transition>
</template>
