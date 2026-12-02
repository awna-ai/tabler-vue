<script setup lang="ts">
defineProps<{
  title?: string | undefined
}>()
defineSlots<{ title?: () => unknown; default?: () => unknown }>()
</script>

<template>
  <div>
    <dt class="datagrid-title">
      <slot name="title">{{ title }}</slot>
    </dt>
    <dd class="mb-0">
      <slot />
    </dd>
  </div>
</template>
