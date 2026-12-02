<script setup lang="ts">
import { computed } from 'vue'
import { useTablerVue } from '../config/inject.js'
import { backgroundColors } from '../tokens/background.js'
import type { TablerColor } from '../tokens/colors.js'
import { progressSizes, type ProgressSize } from '../tokens/progress.js'
import type { ProgressSegment } from './progress.js'

const props = withDefaults(
  defineProps<{
    value?: number | undefined
    max?: number | undefined
    color?: TablerColor | undefined
    striped?: boolean | undefined
    animated?: boolean | undefined
    indeterminate?: boolean | undefined
    size?: ProgressSize | undefined
    label?: string | undefined
    segments?: readonly ProgressSegment[] | undefined
  }>(),
  {
    value: 0,
    max: 100,
    color: undefined,
    striped: false,
    animated: false,
    indeterminate: false,
    size: 'md',
    label: undefined,
    segments: undefined,
  },
)
const { locale } = useTablerVue()
const safeMax = computed(() => (Number.isFinite(props.max) && props.max > 0 ? props.max : 100))
const validSegments = computed<ProgressSegment[]>(() =>
  Array.isArray(props.segments)
    ? props.segments.filter(
        (segment: unknown): segment is ProgressSegment => typeof segment === 'object' && segment !== null,
      )
    : [],
)
const stacked = computed(() => validSegments.value.length > 0)
const segmentClasses = computed(() =>
  validSegments.value.map((segment) => barClasses(segment.color, segment.striped, segment.animated)),
)
const singleBarClasses = computed(() =>
  barClasses(props.color, !props.indeterminate && props.striped, !props.indeterminate && props.animated),
)
const sizeClass = computed(() =>
  Object.hasOwn(progressSizes, props.size) ? progressSizes[props.size] : progressSizes.md,
)
function clamp(value: number): number {
  return Number.isFinite(value) ? Math.min(Math.max(value, 0), safeMax.value) : 0
}
function width(value: number): string {
  return `${String((clamp(value) / safeMax.value) * 100)}%`
}
function name(label?: string): string {
  return typeof label === 'string' && label.trim() ? label.trim() : locale.value.progress
}
function barClasses(color?: TablerColor, striped = false, animated = false) {
  return [
    color && Object.hasOwn(backgroundColors, color) ? backgroundColors[color] : undefined,
    { 'progress-bar-striped': striped, 'progress-bar-animated': striped && animated },
  ]
}
</script>

<template>
  <div v-if="stacked" class="progress-stacked" :class="sizeClass">
    <div
      v-for="(segment, index) in validSegments"
      :key="index"
      class="progress"
      :class="sizeClass"
      role="progressbar"
      aria-valuemin="0"
      :aria-valuemax="safeMax"
      :aria-valuenow="clamp(segment.value)"
      :aria-label="name(segment.label)"
      :style="{ width: width(segment.value) }"
    >
      <div class="progress-bar" :class="segmentClasses[index]" />
    </div>
  </div>
  <div
    v-else
    class="progress"
    :class="sizeClass"
    role="progressbar"
    aria-valuemin="0"
    :aria-valuemax="safeMax"
    :aria-valuenow="indeterminate ? undefined : clamp(value)"
    :aria-label="name(label)"
  >
    <div
      class="progress-bar"
      :class="[singleBarClasses, { 'progress-bar-indeterminate': indeterminate }]"
      :style="indeterminate ? undefined : { width: width(value) }"
    />
  </div>
</template>
