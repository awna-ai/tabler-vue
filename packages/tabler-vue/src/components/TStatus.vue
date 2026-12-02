<script setup lang="ts">
import { computed } from 'vue'
import { statusColors } from '../tokens/status.js'
import type { TablerColor } from '../tokens/colors.js'

const props = defineProps<{
  color?: TablerColor | undefined
  dot?: boolean | undefined
  animated?: boolean | undefined
  lite?: boolean | undefined
}>()
defineSlots<{ default?: () => unknown }>()
const colorClass = computed(() =>
  props.color && Object.hasOwn(statusColors, props.color) ? statusColors[props.color] : undefined,
)
</script>

<template>
  <span class="status" :class="[colorClass, { 'status-lite': lite }]">
    <span v-if="dot" class="status-dot" :class="{ 'status-dot-animated': animated }" aria-hidden="true" />
    <slot />
  </span>
</template>
