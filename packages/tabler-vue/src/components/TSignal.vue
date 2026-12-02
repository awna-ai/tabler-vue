<script setup lang="ts">
import { computed } from 'vue'
import type { TablerColor } from '../tokens/colors.js'
import { signalBars, signalColors, type SignalBars } from '../tokens/signal.js'
import { useTablerVue } from '../config/inject.js'
import { format } from '../config/format.js'

const props = withDefaults(
  defineProps<{
    level: number
    bars?: SignalBars | undefined
    color?: TablerColor | undefined
    label?: string | undefined
  }>(),
  { bars: 3, color: undefined, label: undefined },
)
const { locale } = useTablerVue()
const barCount = computed(() => (signalBars.includes(props.bars) ? props.bars : 3))
const activeCount = computed(() =>
  Number.isFinite(props.level) ? Math.min(barCount.value, Math.max(0, Math.round(props.level))) : 0,
)
const name = computed(() =>
  typeof props.label === 'string' && props.label.trim()
    ? props.label
    : format(locale.value.signal, { level: activeCount.value, bars: barCount.value }),
)
const colorClass = computed(() =>
  props.color && Object.hasOwn(signalColors, props.color) ? signalColors[props.color] : undefined,
)
</script>

<template>
  <span class="signal" :class="colorClass" role="img" :aria-label="name">
    <span v-for="n in barCount" :key="n" class="signal-bar" :class="{ active: n <= activeCount }" />
  </span>
</template>
