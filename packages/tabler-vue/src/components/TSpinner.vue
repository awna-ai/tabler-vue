<script setup lang="ts">
import { computed } from 'vue'
import { useTablerVue } from '../config/inject.js'
import type { TablerColor } from '../tokens/colors.js'
import { textColors } from '../tokens/text.js'
import { spinnerVariants, spinnerSmall, type SpinnerVariant, type SpinnerSize } from '../tokens/spinner.js'

const props = withDefaults(
  defineProps<{
    variant?: SpinnerVariant | undefined
    size?: SpinnerSize | undefined
    color?: TablerColor | undefined
    label?: string | undefined
    decorative?: boolean | undefined
  }>(),
  { variant: 'border', size: 'md', color: undefined, label: undefined, decorative: false },
)
const { locale } = useTablerVue()
const variantKey = computed(() => (Object.hasOwn(spinnerVariants, props.variant) ? props.variant : 'border'))
const variantClass = computed(() => spinnerVariants[variantKey.value])
const smallClass = computed(() => (props.size === 'sm' ? spinnerSmall[variantKey.value] : undefined))
const colorClass = computed(() =>
  props.color && Object.hasOwn(textColors, props.color) ? textColors[props.color] : undefined,
)
const name = computed(() =>
  typeof props.label === 'string' && props.label.trim() ? props.label.trim() : locale.value.loading,
)
</script>

<template>
  <span
    :class="[variantClass, smallClass, colorClass]"
    :role="decorative ? undefined : 'status'"
    :aria-hidden="decorative ? 'true' : undefined"
  >
    <span v-if="!decorative" class="visually-hidden">{{ name }}</span>
  </span>
</template>
