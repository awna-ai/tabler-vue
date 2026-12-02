<script setup lang="ts">
defineSlots<{ default?: () => unknown }>()
</script>

<template>
  <div class="tag-list"><slot /></div>
</template>
