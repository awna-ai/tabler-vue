<script setup lang="ts">
import { computed } from 'vue'
import { backgroundColors } from '../tokens/background.js'
import type { TablerColor } from '../tokens/colors.js'
import {
  placeholderWidths,
  placeholderSizes,
  placeholderAnimations,
  type PlaceholderWidth,
  type PlaceholderSize,
  type PlaceholderAnimation,
} from '../tokens/placeholder.js'

const props = withDefaults(
  defineProps<{
    width?: PlaceholderWidth | undefined
    size?: PlaceholderSize | undefined
    color?: TablerColor | undefined
    animation?: PlaceholderAnimation | undefined
  }>(),
  { width: 12, size: 'md', color: undefined, animation: undefined },
)
const widthClass = computed(() =>
  Object.hasOwn(placeholderWidths, props.width) ? placeholderWidths[props.width] : placeholderWidths[12],
)
const sizeClass = computed(() =>
  Object.hasOwn(placeholderSizes, props.size) ? placeholderSizes[props.size] : placeholderSizes.md,
)
const colorClass = computed(() =>
  props.color && Object.hasOwn(backgroundColors, props.color) ? backgroundColors[props.color] : undefined,
)
const animationClass = computed(() =>
  props.animation && Object.hasOwn(placeholderAnimations, props.animation)
    ? placeholderAnimations[props.animation]
    : undefined,
)
</script>

<template>
  <span :class="animationClass" aria-hidden="true">
    <span class="placeholder" :class="[widthClass, sizeClass, colorClass]" />
  </span>
</template>
