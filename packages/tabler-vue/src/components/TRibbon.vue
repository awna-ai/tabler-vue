<script setup lang="ts">
import { computed } from 'vue'
import type { TablerColor } from '../tokens/colors.js'
import { ribbonPositions, ribbonColors, type RibbonPosition } from '../tokens/ribbon.js'

const props = withDefaults(
  defineProps<{
    color?: TablerColor | undefined
    position?: RibbonPosition | undefined
    bookmark?: boolean | undefined
    label?: string | undefined
  }>(),
  { color: undefined, position: 'end', bookmark: false, label: undefined },
)
defineSlots<{ default?: () => unknown }>()
const positionClass = computed(() =>
  Object.hasOwn(ribbonPositions, props.position) ? ribbonPositions[props.position] : ribbonPositions.end,
)
const colorClass = computed(() =>
  props.color && Object.hasOwn(ribbonColors, props.color) ? ribbonColors[props.color] : undefined,
)
</script>

<template>
  <div class="ribbon" :class="[positionClass, colorClass, { 'ribbon-bookmark': bookmark }]">
    <slot />
    <span v-if="typeof label === 'string' && label.trim()" class="visually-hidden">{{ label.trim() }}</span>
  </div>
</template>
