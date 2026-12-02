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
import { computed, ref } from 'vue'
import { provideOverlayLayer } from '../layer/layer.js'
import { useTablerVue } from '../config/inject.js'
import { modalSizes, modalStatusColors, type ModalSize } from '../tokens/modal.js'
import type { TablerColor } from '../tokens/colors.js'
import { useOverlayTransition } from '../layer/hooks.js'
import { isCovered } from '../layer/modal-stack.js'
import { useModalLayer } from '../layer/modal-layer.js'
import { fromToast } from '../layer/toast-target.js'

const open = defineModel<boolean>('open', { default: false })
const emit = defineEmits<{ closed: [] }>()
const props = withDefaults(
  defineProps<{
    title: string
    describedBy?: string
    size?: ModalSize
    status?: TablerColor
    blur?: boolean
    centered?: boolean
    scrollable?: boolean
    dismissible?: boolean
    initialFocus?: string | HTMLElement | null
  }>(),
  { size: 'md', blur: true, dismissible: true },
)
defineSlots<{
  header?(): unknown
  default?(props: { close: () => void }): unknown
  footer?(props: { close: () => void }): unknown
}>()
const { locale } = useTablerVue()
const modalEl = ref<HTMLElement | null>(null)
// Reka's Slot drops a ref on an as-child child, so reach the dialog through its wrapper.
const dialogEl = computed(() => modalEl.value?.querySelector<HTMLElement>('[role="dialog"]') ?? null)
provideOverlayLayer(dialogEl)
const { entry, depth, returnFocus, focusInitially, handleTab } = useModalLayer({
  open,
  wrapper: modalEl,
  dialog: dialogEl,
  initialFocus: () => props.initialFocus,
})
const modal = useOverlayTransition()
const backdrop = useOverlayTransition()

function close() {
  open.value = false
}

function guardDismissal(event: Event) {
  if (!props.dismissible) event.preventDefault()
}

function guardOutside(event: PointerDownOutsideEvent | FocusOutsideEvent) {
  guardDismissal(event)
  if (fromToast(event)) event.preventDefault()
}

function guardPointerDismissal(event: PointerDownOutsideEvent) {
  guardOutside(event)
  const wrapper = modalEl.value
  const originalEvent = event.detail.originalEvent
  if (!wrapper || originalEvent.target !== wrapper) return
  const rect = wrapper.getBoundingClientRect()
  const onScrollbar =
    getComputedStyle(wrapper).direction === 'rtl'
      ? originalEvent.clientX < rect.left + (rect.width - wrapper.clientWidth)
      : originalEvent.clientX >= rect.left + wrapper.clientWidth
  if (onScrollbar) event.preventDefault()
}

let gapPress = false
function recordGapPress(event: PointerEvent) {
  gapPress = event.button === 0 && !event.ctrlKey && event.target === event.currentTarget
}
function dismissGap(event: MouseEvent) {
  if (gapPress && event.target === event.currentTarget && props.dismissible) close()
  gapPress = false
}
</script>

<template>
  <DialogRoot v-model:open="open">
    <DialogPortal to="body">
      <Transition
        :css="false"
        appear
        @enter="
          (el, done) => {
            modal.enter(el, done)
            if (isCovered(entry)) (el as HTMLElement).inert = true
          }
        "
        @leave="modal.leave"
        @enter-cancelled="modal.cancelled"
        @leave-cancelled="modal.cancelled"
      >
        <!-- Reka disables body pointer events, restoring them only on its overlay and content.
             This wrapper must also receive input as the scroll container and outside-click surface. -->
        <div
          v-if="open"
          ref="modalEl"
          class="modal fade d-block"
          :class="{ 'modal-blur': blur }"
          :style="{
            pointerEvents: 'auto',
            zIndex: depth > 0 ? `calc(var(--tblr-modal-zindex) + ${depth * 10})` : undefined,
          }"
          tabindex="-1"
          @keydown.capture="handleTab"
        >
          <DialogContent
            as-child
            aria-modal="true"
            :aria-describedby="describedBy"
            @close-auto-focus="returnFocus"
            @open-auto-focus="focusInitially"
            @escape-key-down="guardDismissal"
            @pointer-down-outside="guardPointerDismissal"
            @interact-outside="guardOutside"
          >
            <div
              class="modal-dialog"
              :class="[
                Object.hasOwn(modalSizes, size) ? modalSizes[size] : undefined,
                { 'modal-dialog-centered': centered, 'modal-dialog-scrollable': scrollable },
              ]"
              @pointerdown="recordGapPress"
              @click="dismissGap"
            >
              <div class="modal-content">
                <div
                  v-if="status"
                  class="modal-status"
                  :class="Object.hasOwn(modalStatusColors, status) ? modalStatusColors[status] : undefined"
                />
                <div class="modal-header">
                  <DialogTitle as="h5" class="modal-title"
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
                <div class="modal-body"><slot :close="close" /></div>
                <div v-if="$slots.footer" class="modal-footer"><slot name="footer" :close="close" /></div>
              </div>
            </div>
          </DialogContent>
        </div>
      </Transition>
      <Transition
        :css="false"
        appear
        @enter="backdrop.enter"
        @leave="(el, done) => backdrop.leaveAfter(el, done, modal)"
        @enter-cancelled="backdrop.cancelled"
        @leave-cancelled="backdrop.cancelled"
        @after-leave="!open && emit('closed')"
      >
        <DialogOverlay
          v-if="open"
          class="modal-backdrop fade"
          :style="{ zIndex: depth > 0 ? `calc(var(--tblr-backdrop-zindex) + ${depth * 10})` : undefined }"
        />
      </Transition>
    </DialogPortal>
  </DialogRoot>
</template>
