<script setup lang="ts">
defineSlots<{ default?: () => unknown }>()
</script>

<template>
  <dl class="datagrid mb-0">
    <slot />
  </dl>
</template>
