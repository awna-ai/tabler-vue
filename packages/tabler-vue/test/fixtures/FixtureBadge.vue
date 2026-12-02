<script setup lang="ts">
const props = defineProps<{ color: 'primary' | 'success' }>()

const colorClass = {
  primary: 'bg-primary text-primary-fg',
  success: 'bg-success text-success-fg',
} as const
</script>

<template>
  <span class="badge" :class="colorClass[props.color]"><slot /></span>
</template>
