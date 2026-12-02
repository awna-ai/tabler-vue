<script setup lang="ts">
import { computed } from 'vue'
import type { TablerColor } from '../tokens/colors.js'
import { starRatingColors } from '../tokens/star-rating.js'
import { useTablerVue } from '../config/inject.js'
import { format } from '../config/format.js'

const props = withDefaults(
  defineProps<{
    value: number
    max?: number | undefined
    color?: TablerColor | undefined
    label?: string | undefined
  }>(),
  { max: 5, color: 'yellow', label: undefined },
)
const { locale } = useTablerVue()
const starCount = computed(() =>
  Number.isInteger(props.max) && props.max >= 1 && props.max <= 10 ? props.max : 5,
)
const shown = computed(() =>
  Number.isFinite(props.value) ? Math.min(starCount.value, Math.max(0, props.value)) : 0,
)
const filled = computed(() => Math.round(shown.value))
const name = computed(() =>
  typeof props.label === 'string' && props.label.trim()
    ? props.label
    : format(locale.value.starRating, {
        value: String(Math.round(shown.value * 10) / 10),
        max: starCount.value,
      }),
)
const colorClass = computed(() =>
  Object.hasOwn(starRatingColors, props.color) ? starRatingColors[props.color] : undefined,
)
</script>

<template>
  <span class="stars" role="img" :aria-label="name">
    <svg
      v-for="n in starCount"
      :key="n"
      class="icon star"
      :class="n <= filled ? [colorClass, 'icon-filled'] : undefined"
      xmlns="http://www.w3.org/2000/svg"
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="2"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      <polygon points="12 3 14.6 8.9 21 9.3 16.1 13.5 17.6 19.8 12 16.4 6.4 19.8 7.9 13.5 3 9.3 9.4 8.9" />
    </svg>
  </span>
</template>
