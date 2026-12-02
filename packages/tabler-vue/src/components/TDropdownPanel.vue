<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { PopoverRoot, PopoverTrigger, PopoverPortal, PopoverContent } from 'reka-ui'
import { provideOverlayLayer, useOverlayLayer } from '../layer/layer.js'
import { tabbableCandidates } from '../layer/focus.js'
import { sameRadioGroup, useTabOut } from '../layer/tab-out.js'
import { dropdownAligns, type DropdownAlign } from '../tokens/dropdown.js'

defineOptions({ inheritAttrs: false })
const props = withDefaults(defineProps<{ label?: string | undefined; align?: DropdownAlign }>(), {
  label: undefined,
  align: 'start',
})
const emit = defineEmits<{ closeAutoFocus: [event: Event] }>()
const open = defineModel<boolean>('open', { default: false })
defineSlots<{
  trigger?(props: { open: boolean }): unknown
  default?(props: { close: () => void }): unknown
}>()
const layer = useOverlayLayer()
const bodyEl = ref<HTMLElement | null>(null)
provideOverlayLayer(bodyEl)
const align = computed(() => (dropdownAligns.includes(props.align) ? props.align : 'start'))
// Reka useForwardExpose.$el resolves as-child to the slotted element itself, not a wrapper.
const triggerRef = ref<{ $el: unknown } | null>(null)
function getTriggerElement() {
  const element = triggerRef.value?.$el
  return typeof HTMLElement !== 'undefined' && element instanceof HTMLElement ? element : undefined
}
// PopoverContentImpl's generated label wins over inherited attrs; Slot merges this child's own label last.
const triggerEl = computed(getTriggerElement)
const { trapTabOut, restoreAfterTabOut } = useTabOut(() => open.value)
let closeDecision: 'pending' | 'prevented' | 'allowed' = 'pending'
watch(open, (value) => {
  if (value) closeDecision = 'pending'
})
function onCloseAutoFocus(event: Event) {
  if (closeDecision === 'prevented') {
    event.preventDefault()
    return
  }
  if (closeDecision === 'allowed') return
  if (!restoreAfterTabOut(event)) emit('closeAutoFocus', event)
  closeDecision = event.defaultPrevented ? 'prevented' : 'allowed'
}
function close() {
  open.value = false
}
function onKeydown(event: KeyboardEvent) {
  if (event.key !== 'Tab') return
  const { defaultPrevented } = event
  if (defaultPrevented) return
  // Reka's as-child chain drops refs; the body's parent is the actual content element.
  const content = bodyEl.value?.parentElement
  if (!content) return
  const candidates = tabbableCandidates(content, true)
  const boundary = event.shiftKey ? candidates[0] : candidates[candidates.length - 1]
  const focused = document.activeElement
  if (focused === boundary || sameRadioGroup(focused, boundary)) {
    trapTabOut(event, content, getTriggerElement(), close)
    // Keep FocusScope's loop from seeing a Tab the panel has already handled.
    if (event.defaultPrevented) event.stopPropagation()
  }
}
function onContentKeydown(event: KeyboardEvent) {
  const content = bodyEl.value?.parentElement
  if (!content || event.target !== content || !event.shiftKey) return
  const { defaultPrevented } = event
  if (defaultPrevented) return
  trapTabOut(event, content, getTriggerElement(), close)
  if (event.defaultPrevented) event.stopPropagation()
}
</script>

<template>
  <PopoverRoot v-model:open="open">
    <PopoverTrigger ref="triggerRef" as-child :class="{ show: open }">
      <slot name="trigger" :open="open">
        <button v-bind="$attrs" type="button" class="btn dropdown-toggle">{{ label }}</button>
      </slot>
    </PopoverTrigger>
    <PopoverPortal :to="layer">
      <PopoverContent
        as-child
        class="dropdown-menu dropdown-menu-card show p-3"
        style="position: relative; max-height: var(--reka-popover-content-available-height); overflow-y: auto"
        :align="align"
        :side-offset="4"
        :collision-padding="8"
        @keydown.capture="onContentKeydown"
        @close-auto-focus="onCloseAutoFocus"
      >
        <div v-bind="triggerEl?.id ? { 'aria-labelledby': triggerEl.id } : {}">
          <div ref="bodyEl" @keydown="onKeydown"><slot :close="close" /></div>
        </div>
      </PopoverContent>
    </PopoverPortal>
  </PopoverRoot>
</template>
