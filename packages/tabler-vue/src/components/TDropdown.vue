<script setup lang="ts">
import { computed, ref } from 'vue'
import { DropdownMenuRoot, DropdownMenuTrigger, DropdownMenuPortal, DropdownMenuContent } from 'reka-ui'
import { useOverlayLayer } from '../layer/layer.js'
import { useTabOut } from '../layer/tab-out.js'
import { dropdownAligns, dropdownSides, type DropdownAlign, type DropdownSide } from '../tokens/dropdown.js'

defineOptions({ inheritAttrs: false })
const props = withDefaults(
  defineProps<{ label?: string | undefined; align?: DropdownAlign; side?: DropdownSide }>(),
  {
    label: undefined,
    align: 'start',
    side: 'bottom',
  },
)
const open = defineModel<boolean>('open', { default: false })
defineSlots<{
  trigger?(props: { open: boolean }): unknown
  default?(props: { close: () => void }): unknown
}>()
const layer = useOverlayLayer()
const align = computed(() => (dropdownAligns.includes(props.align) ? props.align : 'start'))
const side = computed(() => (dropdownSides.includes(props.side) ? props.side : 'bottom'))
// Reka useForwardExpose.$el resolves as-child to the slotted element itself, not a wrapper.
const triggerRef = ref<{ $el: unknown } | null>(null)
function getTriggerElement() {
  const element = triggerRef.value?.$el
  return typeof HTMLElement !== 'undefined' && element instanceof HTMLElement ? element : undefined
}
const triggerEl = computed(getTriggerElement)
const { trapTabOut, restoreAfterTabOut } = useTabOut(() => open.value)
function close() {
  open.value = false
}
function onKeydown(event: KeyboardEvent) {
  if (event.currentTarget instanceof HTMLElement)
    trapTabOut(event, event.currentTarget, getTriggerElement(), close)
}
</script>

<template>
  <DropdownMenuRoot v-model:open="open" :modal="false">
    <DropdownMenuTrigger ref="triggerRef" as-child :class="{ show: open }">
      <slot name="trigger" :open="open">
        <button v-bind="$attrs" type="button" class="btn dropdown-toggle">{{ label }}</button>
      </slot>
    </DropdownMenuTrigger>
    <DropdownMenuPortal :to="layer">
      <DropdownMenuContent
        class="dropdown-menu show"
        style="
          position: relative;
          max-height: var(--reka-dropdown-menu-content-available-height);
          overflow-y: auto;
        "
        v-bind="triggerEl?.id ? { 'aria-labelledby': triggerEl.id } : {}"
        :align="align"
        :side="side"
        :side-offset="4"
        :collision-padding="8"
        @keydown="onKeydown"
        @close-auto-focus="restoreAfterTabOut"
      >
        <slot :close="close" />
      </DropdownMenuContent>
    </DropdownMenuPortal>
  </DropdownMenuRoot>
</template>
