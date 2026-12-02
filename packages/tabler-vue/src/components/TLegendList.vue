<script setup lang="ts">
defineProps<{
  vertical?: boolean | undefined
  divided?: boolean | undefined
}>()
defineSlots<{ default?: () => unknown }>()
</script>

<template>
  <div class="legend-list" :class="{ 'legend-list-vertical': vertical, 'legend-list-divided': divided }">
    <slot />
  </div>
</template>
