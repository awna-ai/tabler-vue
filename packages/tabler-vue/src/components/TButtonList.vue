<script setup lang="ts">
import { computed } from 'vue'
import { buttonListAligns, type ButtonListAlign } from '../tokens/button-list.js'

const props = withDefaults(defineProps<{ align?: ButtonListAlign | undefined }>(), { align: 'start' })
defineSlots<{ default?: () => unknown }>()
const alignClass = computed(() =>
  Object.hasOwn(buttonListAligns, props.align) ? buttonListAligns[props.align] : buttonListAligns.start,
)
</script>

<template>
  <div class="btn-list" :class="alignClass"><slot /></div>
</template>
