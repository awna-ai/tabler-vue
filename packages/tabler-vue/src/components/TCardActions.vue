<script setup lang="ts">
defineSlots<{ default?: () => unknown }>()
</script>

<template>
  <div class="card-actions"><slot /></div>
</template>
