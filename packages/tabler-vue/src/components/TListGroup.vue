<script setup lang="ts">
defineProps<{
  flush?: boolean | undefined
  hoverable?: boolean | undefined
}>()
defineSlots<{ default?: () => unknown }>()
</script>

<template>
  <div class="list-group" :class="{ 'list-group-flush': flush, 'list-group-hoverable': hoverable }">
    <slot />
  </div>
</template>
