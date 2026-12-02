<script setup lang="ts">
import { TLegend } from 'tabler-vue'
</script>

<template>
  <TLegend label="Storage" color="blue" value="1,234" unit="GB" size="lg" />
  <TLegend label="API" color="green" :value="99.9" unit="%" />
</template>
