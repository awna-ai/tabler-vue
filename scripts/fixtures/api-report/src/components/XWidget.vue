<script setup lang="ts">
withDefaults(defineProps<{ as?: 'button' | 'a'; label: string }>(), { as: 'button' })
defineEmits<{ select: [value: number] }>()
defineSlots<{ default(props: { label: string }): unknown }>()
function focus() {}
defineExpose({ focus })
</script>

<template>
  <component :is="as"><slot :label="label" /></component>
</template>
