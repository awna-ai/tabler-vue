<script setup lang="ts">
import { TStatus, TStatusDot } from 'tabler-vue'
</script>

<template>
  <TStatus>Online</TStatus>
  <TStatus color="green" dot animated>Online</TStatus>
  <TStatus lite>Available</TStatus>
  <TStatusDot color="red" label="Offline" />
</template>
