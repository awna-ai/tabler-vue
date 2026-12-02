<script setup lang="ts">
import { TSparkline } from 'tabler-vue'

defineOptions({ name: 'SparklineExample' })
</script>

<template>
  <TSparkline label="Signups this week" :values="[3, 4, 2, 6, 5, 8, 7]" color="green" fill spot="last" />
  <TSparkline label="Daily balance" :values="[4, -2, 3, -1, 5]" type="bar" />
  <TSparkline label="Disk used" :values="[72]" type="circle" text="auto" size="lg" square />
</template>
