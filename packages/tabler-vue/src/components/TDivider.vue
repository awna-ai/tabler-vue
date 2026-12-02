<script setup lang="ts">
import { computed } from 'vue'
import { dividerAligns, type DividerAlign } from '../tokens/divider.js'

const props = withDefaults(
  defineProps<{
    label?: string | undefined
    align?: DividerAlign | undefined
  }>(),
  { align: 'center', label: undefined },
)
defineSlots<{ default?: () => unknown }>()
const alignClass = computed(() =>
  props.align !== 'center' && Object.hasOwn(dividerAligns, props.align)
    ? dividerAligns[props.align]
    : undefined,
)
</script>

<template>
  <hr v-if="!(typeof label === 'string' && label.trim()) && !$slots.default" />
  <div v-else class="hr-text" :class="alignClass">
    <span
      ><slot>{{ label }}</slot></span
    >
  </div>
</template>
