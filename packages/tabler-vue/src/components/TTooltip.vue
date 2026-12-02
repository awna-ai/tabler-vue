<script setup lang="ts">
import { Primitive } from 'reka-ui'
import { computed, onBeforeUnmount, onMounted, ref, useId, watch } from 'vue'
import { useSlottedElement } from '../layer/anchor.js'
import { useEscapeLayer } from '../layer/escape.js'
import { useFloatingArrow } from '../layer/floating.js'
import { useOverlayTransition } from '../layer/hooks.js'
import { useOverlayLayer } from '../layer/layer.js'
import { tooltipSides, type TooltipPlacement } from '../tokens/tooltip.js'

defineOptions({ inheritAttrs: false })
const props = withDefaults(defineProps<{ text?: string | undefined; placement?: TooltipPlacement }>(), {
  text: undefined,
  placement: 'top',
})
const open = defineModel<boolean>('open', { default: false })
const slots = defineSlots<{ trigger(): unknown; default?(): unknown }>()

// Long enough to cross the 6px gap onto the tooltip, which WCAG 1.4.13 requires to stay open under the pointer.
const hideDelay = 100
const id = useId()
const mounted = ref(false)
const { host: anchor, element: triggerEl } = useSlottedElement()
const floatingEl = ref<HTMLElement | null>(null)
const arrowEl = ref<HTMLElement | null>(null)
const layer = useOverlayLayer()
const transition = useOverlayTransition()
const placement = computed(() => (Object.hasOwn(tooltipSides, props.placement) ? props.placement : 'top'))
const { floatingStyles, arrowStyles } = useFloatingArrow({
  reference: triggerEl,
  floating: floatingEl,
  arrow: arrowEl,
  sides: tooltipSides,
  placement,
  offset: 6,
})
const hasContent = () => Boolean(props.text) || slots.default !== undefined
const shown = computed(() => mounted.value && open.value && hasContent())

let hovering = false
let focused = false
let hideTimer: ReturnType<typeof setTimeout> | undefined
function cancelHide() {
  clearTimeout(hideTimer)
  hideTimer = undefined
}
function show() {
  cancelHide()
  if (hasContent()) open.value = true
}
function hide() {
  cancelHide()
  open.value = false
}
function enterTrigger() {
  hovering = true
  show()
}
function enterTooltip() {
  hovering = true
  cancelHide()
}
function leave() {
  hovering = false
  if (focused) return
  cancelHide()
  hideTimer = setTimeout(hide, hideDelay)
}
// Keyboard focus shows and holds it; a mouse press focuses without :focus-visible, so hover alone governs then.
function focus(event: FocusEvent) {
  focused = event.target instanceof Element && event.target.matches(':focus-visible')
  if (focused) show()
}
function blur() {
  focused = false
  if (!hovering) hide()
}
useEscapeLayer(
  () => shown.value,
  () => floatingEl.value,
  hide,
)
// A removed tooltip may never send its mouseleave, so the pointer is taken as gone once it hides, whatever hid it.
watch(shown, (on) => {
  if (!on) hovering = false
})
function describedBy(element: HTMLElement): string[] {
  return (element.getAttribute('aria-describedby') ?? '').split(/\s+/).filter(Boolean)
}
// The template binding takes the id to whichever element the slot renders, but the trigger's own
// `aria-describedby` wins Reka's merge, so the id also joins the element's list, and rejoins it after Vue patches it.
watch(
  [shown, triggerEl],
  ([on, element], _, onCleanup) => {
    if (!on || !element) return
    const link = () => {
      const ids = describedBy(element)
      if (!ids.includes(id)) element.setAttribute('aria-describedby', [...ids, id].join(' '))
    }
    link()
    const observer = new MutationObserver(link)
    observer.observe(element, { attributes: true, attributeFilter: ['aria-describedby'] })
    onCleanup(() => {
      observer.disconnect()
      const rest = describedBy(element).filter((token) => token !== id)
      if (rest.length > 0) element.setAttribute('aria-describedby', rest.join(' '))
      else element.removeAttribute('aria-describedby')
    })
  },
  { flush: 'post' },
)
onMounted(() => {
  mounted.value = true
})
onBeforeUnmount(cancelHide)
</script>

<template>
  <Primitive
    ref="anchor"
    as-child
    v-bind="$attrs"
    :aria-describedby="shown ? id : undefined"
    @mouseenter="enterTrigger"
    @mouseleave="leave"
    @focus="focus"
    @blur="blur"
  >
    <slot name="trigger" />
  </Primitive>
  <Teleport v-if="mounted" :to="layer">
    <Transition
      appear
      :css="false"
      @enter="transition.enter"
      @leave="transition.leave"
      @enter-cancelled="transition.cancelled"
      @leave-cancelled="transition.cancelled"
    >
      <div
        v-if="shown"
        :id="id"
        ref="floatingEl"
        class="tooltip fade"
        role="tooltip"
        :style="floatingStyles"
        @mouseenter="enterTooltip"
        @mouseleave="leave"
      >
        <div ref="arrowEl" class="tooltip-arrow" :style="arrowStyles" />
        <div class="tooltip-inner">
          <slot>{{ text }}</slot>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>
