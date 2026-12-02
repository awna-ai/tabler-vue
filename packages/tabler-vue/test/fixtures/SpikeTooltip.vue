<script setup lang="ts">
import type { Side } from '@floating-ui/vue'
import { computed, onMounted, ref, useId } from 'vue'
import { useFloatingArrow } from '../../src/layer/floating'
import { useOverlayTransition } from '../../src/layer/hooks'
import { useOverlayLayer } from '../../src/layer/layer'
import { tooltipSides } from '../../src/tokens/tooltip'

const props = withDefaults(
  defineProps<{ text: string; label?: string; placement?: Side; open?: boolean | undefined }>(),
  {
    label: 'Help',
    placement: 'top',
    open: undefined,
  },
)
const id = useId()
const mounted = ref(false)
const hovered = ref(false)
const focused = ref(false)
const shown = computed(() => mounted.value && (props.open ?? (hovered.value || focused.value)))
const triggerEl = ref<HTMLElement | null>(null)
const floatingEl = ref<HTMLElement | null>(null)
const arrowEl = ref<HTMLElement | null>(null)
const layer = useOverlayLayer()
const transition = useOverlayTransition()
const { floatingStyles, arrowStyles } = useFloatingArrow({
  reference: triggerEl,
  floating: floatingEl,
  arrow: arrowEl,
  sides: tooltipSides,
  placement: () => props.placement,
  offset: 6,
})
onMounted(() => {
  mounted.value = true
})

function dismiss(event: KeyboardEvent) {
  if (event.key !== 'Escape') return
  hovered.value = false
  focused.value = false
}
</script>

<template>
  <button
    ref="triggerEl"
    type="button"
    class="btn"
    :aria-describedby="shown ? id : undefined"
    @mouseenter="hovered = true"
    @mouseleave="hovered = false"
    @focus="focused = true"
    @blur="focused = false"
    @keydown="dismiss"
  >
    {{ label }}
  </button>
  <Teleport :to="layer">
    <Transition
      :css="false"
      @enter="transition.enter"
      @leave="transition.leave"
      @enter-cancelled="transition.cancelled"
      @leave-cancelled="transition.cancelled"
    >
      <div v-if="shown" :id="id" ref="floatingEl" class="tooltip fade" role="tooltip" :style="floatingStyles">
        <div ref="arrowEl" class="tooltip-arrow" :style="arrowStyles" />
        <div class="tooltip-inner">{{ text }}</div>
      </div>
    </Transition>
  </Teleport>
</template>
