<script setup lang="ts">
import { TSignal } from 'tabler-vue'
</script>

<template>
  <TSignal :level="2" :bars="4" color="green" />
  <TSignal :level="4" :bars="5" label="Wi-Fi strong" />
</template>
