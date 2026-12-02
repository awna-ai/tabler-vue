<script setup lang="ts">
import type { TablerColor } from '../tokens/colors.js'
import type { TablerSize } from '../tokens/sizes.js'
import { badgeColors, badgeSizes, badgeShapes } from '../tokens/badge.js'
import type { BadgeVariant } from '../tokens/badge.js'

interface Props {
  color?: TablerColor
  variant?: BadgeVariant
  size?: TablerSize
  shape?: 'pill'
}

withDefaults(defineProps<Props>(), { variant: 'solid', size: 'md' })

defineSlots<{ default?: () => unknown }>()
</script>

<template>
  <span
    class="badge"
    :class="[
      { 'badge-outline': variant === 'outline' },
      color && Object.hasOwn(badgeColors, variant) && Object.hasOwn(badgeColors[variant], color)
        ? badgeColors[variant][color]
        : undefined,
      badgeSizes[size],
      shape && badgeShapes[shape],
    ]"
  >
    <slot />
  </span>
</template>
