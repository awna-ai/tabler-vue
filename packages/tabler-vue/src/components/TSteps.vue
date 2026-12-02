<script setup lang="ts">
import { computed } from 'vue'
import { stepsColors, type StepsColor } from '../tokens/steps.js'

const props = defineProps<{
  color?: StepsColor | undefined
  counter?: boolean | undefined
  vertical?: boolean | undefined
  label?: string | undefined
}>()
defineSlots<{ default?: () => unknown }>()
const colorClass = computed(() =>
  props.color && Object.hasOwn(stepsColors, props.color) ? stepsColors[props.color] : undefined,
)
</script>

<template>
  <ol
    class="steps"
    :class="[colorClass, { 'steps-counter': counter, 'steps-vertical': vertical }]"
    :aria-label="typeof label === 'string' && label.trim() ? label : undefined"
  >
    <slot />
  </ol>
</template>
