<script setup lang="ts">
import { computed } from 'vue'
import type { TablerColor } from '../tokens/colors.js'
import { legendColors, type LegendSize } from '../tokens/legend.js'

const props = withDefaults(
  defineProps<{
    label?: string | undefined
    color?: TablerColor | undefined
    value?: string | number | undefined
    unit?: string | undefined
    off?: boolean | undefined
    size?: LegendSize | undefined
  }>(),
  { size: 'md', label: undefined, color: undefined, value: undefined, unit: undefined, off: false },
)
defineSlots<{
  default?: () => unknown
  value?: () => unknown
}>()
const text = computed(() => (typeof props.value === 'number' ? String(props.value) : props.value))
const colorClass = computed(() =>
  props.color && Object.hasOwn(legendColors, props.color) ? legendColors[props.color] : undefined,
)
</script>

<template>
  <span class="legend" :class="[colorClass, { 'legend-off': off, 'legend-lg': size === 'lg' }]">
    <span class="legend-dot" aria-hidden="true" />
    <span v-if="label !== undefined || $slots.default"
      ><slot>{{ label }}</slot></span
    >
    <span v-if="value !== undefined || $slots.value" class="legend-value"
      ><slot name="value">{{ text }}</slot
      ><template v-if="unit !== undefined"
        >{{ ' ' }}<span class="legend-unit">{{ unit }}</span></template
      ></span
    >
  </span>
</template>
