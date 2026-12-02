<script setup lang="ts">
defineSlots<{ default?: () => unknown }>()
</script>

<template>
  <span class="input-group-text"><slot /></span>
</template>
