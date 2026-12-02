<script setup lang="ts">
import {
  DialogClose,
  DialogContent,
  DialogOverlay,
  DialogPortal,
  DialogRoot,
  DialogTitle,
  type FocusOutsideEvent,
  type PointerDownOutsideEvent,
} from 'reka-ui'
import { computed, ref, watch } from 'vue'
import { useTablerVue } from '../config/inject.js'
import { tabbableCandidates } from '../layer/focus.js'
import { useOverlayTransition } from '../layer/hooks.js'
import { provideOverlayLayer } from '../layer/layer.js'
import { useModalLayer } from '../layer/modal-layer.js'
import { isCovered } from '../layer/modal-stack.js'
import { offcanvasPlacements, type OffcanvasPlacement } from '../tokens/offcanvas.js'
import { fromToast } from '../layer/toast-target.js'

const open = defineModel<boolean>('open', { default: false })
const emit = defineEmits<{ closed: [] }>()
const props = withDefaults(
  defineProps<{
    title: string
    placement?: OffcanvasPlacement
    width?: number
    modal?: boolean
    dismissible?: boolean
  }>(),
  { placement: 'end', modal: true, dismissible: true },
)
defineSlots<{
  header?(): unknown
  default?(props: { close: () => void }): unknown
  footer?(props: { close: () => void }): unknown
}>()
const { locale } = useTablerVue()
const panelEl = ref<HTMLElement | null>(null)
// Keep the chosen mode through the close transition, sampling again on the next opening.
const modal = ref(props.modal)
let opener: HTMLElement | SVGElement | null = null
watch(
  open,
  (isOpen) => {
    if (!isOpen) return
    modal.value = props.modal
    if (modal.value || typeof document === 'undefined') return
    const active = document.activeElement
    opener =
      active !== document.body && (active instanceof HTMLElement || active instanceof SVGElement)
        ? active
        : null
  },
  { flush: 'pre', immediate: true },
)
const { entry, depth, returnFocus, focusInitially, handleTab, isUnmounting } = useModalLayer({
  open,
  wrapper: panelEl,
  dialog: panelEl,
  initialFocus: () => undefined,
  enabled: () => (open.value ? props.modal : modal.value),
})
provideOverlayLayer(panelEl)
const panel = useOverlayTransition({ hiding: true })
const backdrop = useOverlayTransition()
const panelStyle = computed(() => ({
  '--tblr-offcanvas-width':
    typeof props.width === 'number' && Number.isFinite(props.width) && props.width > 0
      ? `${String(props.width)}px`
      : undefined,
  zIndex:
    modal.value && depth.value > 0
      ? `calc(var(--tblr-modal-zindex, 1055) + ${String(depth.value * 10)})`
      : undefined,
}))
function close() {
  open.value = false
}
function enter(element: Element, done: () => void) {
  // Reka's as-child Slot drops the child's ref; the transition receives the actual panel.
  panelEl.value = element as HTMLElement
  if (!modal.value) backdrop.cancelled()
  panel.enter(element, done)
  if (modal.value && isCovered(entry)) (element as HTMLElement).inert = true
}
function afterPanelLeave() {
  if (open.value) return
  panelEl.value = null
  if (!modal.value) emit('closed')
}
function guardDismissal(event: Event) {
  if (!props.dismissible) event.preventDefault()
}
// Reka's DialogContentImpl records the trigger; DialogContentNonModal.onInteractOutside guards it.
function guardOutside(event: PointerDownOutsideEvent | FocusOutsideEvent) {
  guardDismissal(event)
  if (fromToast(event)) event.preventDefault()
}

function guardPointerDismissal(event: PointerDownOutsideEvent) {
  guardOutside(event)
  const originalEvent = event.detail.originalEvent
  if (!modal.value && (originalEvent.button === 2 || (originalEvent.button === 0 && originalEvent.ctrlKey)))
    event.preventDefault()
}
function guardFocusOutside(event: Event) {
  if (!modal.value) event.preventDefault()
}
function closeAutoFocus(event: Event) {
  if (modal.value) {
    returnFocus(event)
    return
  }
  event.preventDefault()
  const target = opener
  const panel = panelEl.value
  opener = null
  // Outside pointerdown dismisses before its target receives focus. Check after that focus move.
  setTimeout(() => {
    if ((open.value && !isUnmounting()) || typeof document === 'undefined') return
    const active = document.activeElement
    if (target?.isConnected && (active === document.body || (active && panel?.contains(active)))) {
      target.focus({ preventScroll: true })
    }
  }, 0)
}
function keydown(event: KeyboardEvent) {
  if (modal.value) {
    handleTab(event)
    return
  }
  const panel = panelEl.value
  if (!panel) return
  if (
    event.key === 'Tab' &&
    !event.altKey &&
    !event.ctrlKey &&
    !event.metaKey &&
    document.activeElement === panel &&
    tabbableCandidates(panel).length === 0
  )
    event.stopImmediatePropagation()
}
function dockedTabEdge(event: KeyboardEvent) {
  if (modal.value || event.key !== 'Tab' || event.altKey || event.ctrlKey || event.metaKey) return
  const panel = panelEl.value
  if (
    !panel ||
    !(event.target instanceof Element) ||
    event.target.closest('[data-dismissable-layer]') !== panel
  )
    return
  const candidates = tabbableCandidates(panel)
  const edge = event.shiftKey ? candidates[0] : candidates.at(-1)
  // Stop Reka's panel-level loop after consumer listeners, preserving the browser's Tab move.
  if (document.activeElement === edge) event.stopPropagation()
}
</script>

<template>
  <DialogRoot v-model:open="open" :modal="modal">
    <DialogPortal to="body">
      <Transition
        :css="false"
        appear
        @enter="enter"
        @leave="panel.leave"
        @enter-cancelled="panel.cancelled"
        @leave-cancelled="panel.cancelled"
        @after-leave="afterPanelLeave"
      >
        <DialogContent
          v-if="open"
          as-child
          :aria-modal="modal ? 'true' : undefined"
          :aria-describedby="undefined"
          @open-auto-focus="modal ? focusInitially($event) : undefined"
          @close-auto-focus="closeAutoFocus"
          @escape-key-down="guardDismissal"
          @pointer-down-outside="guardPointerDismissal"
          @focus-outside="guardFocusOutside"
          @interact-outside="guardOutside"
        >
          <div
            class="offcanvas"
            :class="
              Object.hasOwn(offcanvasPlacements, placement) ? offcanvasPlacements[placement] : undefined
            "
            :style="panelStyle"
            tabindex="-1"
            @keydown.capture="keydown"
          >
            <div class="offcanvas-header" @keydown="dockedTabEdge">
              <DialogTitle as="h5" class="offcanvas-title"
                ><slot name="header">{{ title }}</slot></DialogTitle
              >
              <DialogClose
                v-if="dismissible"
                as="button"
                type="button"
                class="btn-close"
                :aria-label="locale.close"
              />
            </div>
            <div class="offcanvas-body" @keydown="dockedTabEdge"><slot :close="close" /></div>
            <div v-if="$slots.footer" class="offcanvas-footer" @keydown="dockedTabEdge">
              <slot name="footer" :close="close" />
            </div>
          </div>
        </DialogContent>
      </Transition>
      <Transition
        :css="false"
        appear
        @enter="backdrop.enter"
        @leave="(el, done) => backdrop.leaveAfter(el, done, panel)"
        @enter-cancelled="backdrop.cancelled"
        @leave-cancelled="backdrop.cancelled"
        @after-leave="!open && emit('closed')"
      >
        <DialogOverlay
          v-if="open && modal"
          class="offcanvas-backdrop fade"
          :style="{
            zIndex: depth > 0 ? `calc(var(--tblr-backdrop-zindex, 1050) + ${depth * 10})` : undefined,
          }"
        />
      </Transition>
    </DialogPortal>
  </DialogRoot>
</template>
