<script setup lang="ts">
defineProps<{ active?: boolean | undefined }>()
defineSlots<{ default?: () => unknown }>()
</script>

<template>
  <li class="step-item" :class="{ active }" :aria-current="active ? 'step' : undefined"><slot /></li>
</template>
