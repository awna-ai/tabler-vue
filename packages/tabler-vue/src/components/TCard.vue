<script setup lang="ts">
import { computed } from 'vue'
import type { TablerColor } from '../tokens/colors.js'
import { backgroundColors } from '../tokens/background.js'
import {
  cardStatusPositions,
  cardLinkEffects,
  cardStampSizes,
  type CardStatusPosition,
  type CardLinkEffect,
  type CardStampSize,
} from '../tokens/card.js'

const props = withDefaults(
  defineProps<{
    as?: 'div' | 'a' | undefined
    active?: boolean | undefined
    linkEffect?: CardLinkEffect | undefined
    status?: TablerColor | undefined
    statusPosition?: CardStatusPosition | undefined
    stampColor?: TablerColor | undefined
    stampSize?: CardStampSize | undefined
  }>(),
  {
    as: 'div',
    active: false,
    linkEffect: undefined,
    status: undefined,
    statusPosition: 'top',
    stampColor: undefined,
    stampSize: 'md',
  },
)
defineSlots<{
  default?: () => unknown
  stamp?: () => unknown
}>()
const tag = computed(() => (props.as === 'a' ? 'a' : 'div'))
const statusClass = computed(() =>
  props.status && Object.hasOwn(backgroundColors, props.status) ? backgroundColors[props.status] : undefined,
)
const statusPositionClass = computed(() =>
  Object.hasOwn(cardStatusPositions, props.statusPosition)
    ? cardStatusPositions[props.statusPosition]
    : cardStatusPositions.top,
)
const linkEffectClass = computed(() =>
  props.as === 'a' && props.linkEffect && Object.hasOwn(cardLinkEffects, props.linkEffect)
    ? cardLinkEffects[props.linkEffect]
    : undefined,
)
const stampColorClass = computed(() =>
  props.stampColor && Object.hasOwn(backgroundColors, props.stampColor)
    ? backgroundColors[props.stampColor]
    : undefined,
)
const stampSizeClass = computed(() =>
  Object.hasOwn(cardStampSizes, props.stampSize) ? cardStampSizes[props.stampSize] : cardStampSizes.md,
)
</script>

<template>
  <component
    :is="tag"
    class="card"
    :class="[{ 'card-active': active, 'card-link': as === 'a' }, linkEffectClass]"
  >
    <div v-if="statusClass" :class="[statusPositionClass, statusClass]" aria-hidden="true" />
    <div v-if="$slots.stamp" class="card-stamp" :class="stampSizeClass" aria-hidden="true">
      <div class="card-stamp-icon" :class="stampColorClass"><slot name="stamp" /></div>
    </div>
    <slot />
  </component>
</template>
