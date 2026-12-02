<script setup lang="ts">
import { TProgress, type ProgressSegment } from 'tabler-vue'

const segments: readonly ProgressSegment[] = [
  { value: 30, color: 'primary', label: 'Used' },
  { value: 20, color: 'warning', label: 'Reserved' },
]
</script>

<template>
  <TProgress :value="40" label="Upload" />
  <TProgress :segments="segments" size="sm" />
</template>
