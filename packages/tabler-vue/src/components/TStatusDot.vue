<script setup lang="ts">
import { computed } from 'vue'
import { statusColors } from '../tokens/status.js'
import type { TablerColor } from '../tokens/colors.js'

const props = defineProps<{
  color?: TablerColor | undefined
  animated?: boolean | undefined
  label?: string | undefined
}>()
const colorClass = computed(() =>
  props.color && Object.hasOwn(statusColors, props.color) ? statusColors[props.color] : undefined,
)
const name = computed(() =>
  typeof props.label === 'string' && props.label.trim() ? props.label.trim() : undefined,
)
</script>

<template>
  <span
    class="status-dot"
    :class="[colorClass, { 'status-dot-animated': animated }]"
    :role="name ? 'img' : undefined"
    :aria-label="name"
    :aria-hidden="name ? undefined : 'true'"
  />
</template>
