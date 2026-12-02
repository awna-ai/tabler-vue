<script setup lang="ts">
import { computed } from 'vue'
import TBadge from './TBadge.vue'
import type { StatTileChange } from './stat-tile.js'
import type { TablerColor } from '../tokens/colors.js'
import { statTileStatus, statTileIcon } from '../tokens/stat-tile.js'
import { useTablerVue } from '../config/inject.js'

const props = defineProps<{
  label: string
  value: string | number
  sub?: string | undefined
  tone?: TablerColor | undefined
  change?: StatTileChange | undefined
  loading?: boolean | undefined
}>()
defineSlots<{
  icon?: () => unknown
  sparkline?: () => unknown
  breakdown?: () => unknown
}>()
const { locale } = useTablerVue()
const text = computed(() => (typeof props.value === 'number' ? String(props.value) : props.value))
const statusClass = computed(() =>
  props.tone && Object.hasOwn(statTileStatus, props.tone) ? statTileStatus[props.tone] : undefined,
)
const iconClass = computed(() =>
  props.tone && Object.hasOwn(statTileIcon, props.tone) ? statTileIcon[props.tone] : undefined,
)
</script>

<template>
  <div class="card">
    <div v-if="statusClass" class="card-status-start" :class="statusClass" />
    <span class="visually-hidden" role="status">{{ loading ? locale.loading : '' }}</span>
    <div class="card-body" :aria-busy="loading ? 'true' : undefined">
      <div class="row g-3 align-items-center">
        <div v-if="$slots.icon" class="col-auto">
          <span class="avatar" :class="iconClass"><slot name="icon" /></span>
        </div>
        <div class="col">
          <div class="subheader">{{ label }}</div>
          <template v-if="loading">
            <div class="placeholder-glow" aria-hidden="true">
              <div class="h1 mb-0"><span class="placeholder col-6" /></div>
              <div v-if="sub !== undefined"><span class="placeholder col-8" /></div>
            </div>
          </template>
          <template v-else>
            <div class="d-flex flex-wrap align-items-baseline gap-2">
              <div class="h1 mb-0" style="font-variant-numeric: tabular-nums">{{ text }}</div>
              <TBadge v-if="change" variant="light" :color="change.tone">{{ change.text }}</TBadge>
            </div>
            <div v-if="sub !== undefined" class="text-secondary">{{ sub }}</div>
          </template>
        </div>
      </div>
      <div v-if="$slots.breakdown && !loading" class="mt-3"><slot name="breakdown" /></div>
    </div>
    <slot v-if="!loading" name="sparkline" />
  </div>
</template>
