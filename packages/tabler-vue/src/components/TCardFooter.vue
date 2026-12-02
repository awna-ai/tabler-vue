<script setup lang="ts">
defineSlots<{ default?: () => unknown }>()
</script>

<template>
  <div class="card-footer"><slot /></div>
</template>
