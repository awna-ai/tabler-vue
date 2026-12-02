<script setup lang="ts">
import { TTracking } from 'tabler-vue'
</script>

<template>
  <TTracking
    label="Uptime"
    :blocks="[{ title: 'Up', color: 'success' }, { title: 'Down', color: 'danger' }, { title: 'No data' }]"
    squares
  />
</template>
