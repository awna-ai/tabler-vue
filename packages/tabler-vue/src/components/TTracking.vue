<script setup lang="ts">
import { computed } from 'vue'
import type { TrackingBlock } from './tracking.js'
import type { TablerColor } from '../tokens/colors.js'
import { trackingColors } from '../tokens/tracking.js'

const props = defineProps<{
  blocks: readonly TrackingBlock[]
  label: string
  squares?: boolean | undefined
}>()
const blockClasses = computed(() => props.blocks.map((block) => colorClass(block.color)))

function colorClass(color: TablerColor | undefined) {
  return color && Object.hasOwn(trackingColors, color) ? trackingColors[color] : undefined
}
</script>

<template>
  <div class="tracking" :class="{ 'tracking-squares': squares }" role="list" :aria-label="label">
    <div
      v-for="(block, index) in blocks"
      :key="index"
      role="listitem"
      class="tracking-block"
      :class="blockClasses[index]"
      :title="block.title"
    >
      <span class="visually-hidden">{{ block.title }}</span>
    </div>
  </div>
</template>
