<script setup lang="ts">
import { Primitive } from 'reka-ui'
import { computed, onMounted, ref, useId, watch } from 'vue'
import { useSlottedElement } from '../layer/anchor.js'
import { useDocumentListener } from '../layer/document-listener.js'
import { useEscapeLayer } from '../layer/escape.js'
import { useFloatingArrow } from '../layer/floating.js'
import { useOverlayTransition } from '../layer/hooks.js'
import { provideOverlayLayer, useOverlayLayer } from '../layer/layer.js'
import { tabLeaves, useTabOut } from '../layer/tab-out.js'
import { popoverSides, type PopoverPlacement } from '../tokens/popover.js'

defineOptions({ inheritAttrs: false })
const props = withDefaults(
  defineProps<{
    title?: string | undefined
    content?: string | undefined
    label?: string | undefined
    placement?: PopoverPlacement
  }>(),
  { title: undefined, content: undefined, label: undefined, placement: 'right' },
)
const open = defineModel<boolean>('open', { default: false })
const slots = defineSlots<{
  trigger?(props: { open: boolean }): unknown
  title?(): unknown
  default?(props: { close: () => void }): unknown
}>()

const id = useId()
const titleId = `${id}-title`
const mounted = ref(false)
const { host: anchor, element: triggerEl, sync } = useSlottedElement()
const floatingEl = ref<HTMLElement | null>(null)
const arrowEl = ref<HTMLElement | null>(null)
const layer = useOverlayLayer()
// Overlays opened from inside the popover portal into it, so they stack above it.
provideOverlayLayer(floatingEl)
const transition = useOverlayTransition()
const placement = computed(() => (Object.hasOwn(popoverSides, props.placement) ? props.placement : 'right'))
const { floatingStyles, arrowStyles } = useFloatingArrow({
  reference: triggerEl,
  floating: floatingEl,
  arrow: arrowEl,
  sides: popoverSides,
  placement,
  offset: 8,
})
const shown = computed(() => mounted.value && open.value)
const hasTitle = () => Boolean(props.title) || slots.title !== undefined
const { trapTabOut, restoreAfterTabOut } = useTabOut(() => open.value)

function close() {
  open.value = false
}
function toggle() {
  open.value = !open.value
}
// A non-modal dialog (WAI-ARIA APG): focus moves in as it opens, and back to the trigger if it closes from inside.
watch(
  floatingEl,
  (element) => {
    if (element && open.value) element.focus({ preventScroll: true })
  },
  { flush: 'post' },
)
watch(open, (value) => {
  if (!value && floatingEl.value?.contains(document.activeElement)) sync()?.focus()
})
// The portalled popover sits at the end of its layer, so a Tab out of it goes where it would after the trigger.
function onKeydown(event: KeyboardEvent) {
  const content = floatingEl.value
  const { defaultPrevented } = event
  if (event.key !== 'Tab' || defaultPrevented || !content || !tabLeaves(event, content)) return
  trapTabOut(event, content, sync(), close)
  restoreAfterTabOut(event)
  // Keep a dialog's focus loop from seeing a Tab the popover has already handled.
  if (event.defaultPrevented) event.stopPropagation()
}
useEscapeLayer(
  () => shown.value,
  () => floatingEl.value,
  close,
)
useDocumentListener(
  () => shown.value,
  'pointerdown',
  (event) => {
    const target = event.target
    if (!(target instanceof Node)) return
    if (floatingEl.value?.contains(target) || sync()?.contains(target)) return
    close()
  },
  true,
)
onMounted(() => {
  mounted.value = true
})
</script>

<template>
  <Primitive
    ref="anchor"
    as-child
    v-bind="$attrs"
    aria-haspopup="dialog"
    :aria-expanded="String(open)"
    :aria-controls="shown ? id : undefined"
    @click="toggle"
  >
    <slot name="trigger" :open="open">
      <button type="button" class="btn">{{ label }}</button>
    </slot>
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
        class="popover fade"
        role="dialog"
        tabindex="-1"
        :aria-labelledby="hasTitle() ? titleId : undefined"
        :aria-label="hasTitle() ? undefined : label"
        :style="floatingStyles"
        @keydown="onKeydown"
      >
        <div ref="arrowEl" class="popover-arrow" :style="arrowStyles" />
        <h3 v-if="hasTitle()" :id="titleId" class="popover-header">
          <slot name="title">{{ title }}</slot>
        </h3>
        <div class="popover-body">
          <slot :close="close">{{ content }}</slot>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>
