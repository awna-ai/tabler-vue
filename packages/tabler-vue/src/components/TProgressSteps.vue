<script setup lang="ts">
import { computed } from 'vue'
import type { TablerColor } from '../tokens/colors.js'
import { backgroundColors } from '../tokens/background.js'
import { useTablerVue } from '../config/inject.js'
import { format } from '../config/format.js'

const props = withDefaults(
  defineProps<{
    total: number
    value: number
    color?: TablerColor | undefined
    label?: string | undefined
  }>(),
  { color: 'primary', label: undefined },
)
const { locale } = useTablerVue()
const count = computed(() =>
  Number.isFinite(props.total) ? Math.min(50, Math.max(1, Math.round(props.total))) : 1,
)
const completed = computed(() =>
  Number.isFinite(props.value) ? Math.min(count.value, Math.max(0, Math.round(props.value))) : 0,
)
const colorClass = computed(() =>
  Object.hasOwn(backgroundColors, props.color) ? backgroundColors[props.color] : backgroundColors.primary,
)
const name = computed(() =>
  typeof props.label === 'string' && props.label.trim()
    ? props.label
    : format(locale.value.progressSteps, { value: completed.value, total: count.value }),
)
</script>

<template>
  <div
    class="progress-steps"
    role="progressbar"
    aria-valuemin="0"
    :aria-valuemax="count"
    :aria-valuenow="completed"
    :aria-label="name"
  >
    <div
      v-for="n in count"
      :key="n"
      class="progress-steps-item"
      :class="n <= completed ? colorClass : undefined"
    />
  </div>
</template>
