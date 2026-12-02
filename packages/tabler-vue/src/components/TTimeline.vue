<script setup lang="ts">
defineProps<{
  simple?: boolean | undefined
  label?: string | undefined
}>()
defineSlots<{ default?: () => unknown }>()
</script>

<template>
  <ul
    class="timeline"
    :class="{ 'timeline-simple': simple }"
    :aria-label="typeof label === 'string' && label.trim() ? label : undefined"
  >
    <slot />
  </ul>
</template>
