<script setup lang="ts">
import { ref } from 'vue'
import { TSegmentedControl, type TSegmentedOption } from 'tabler-vue'

const period = ref('weekly')
const periods: TSegmentedOption[] = [
  { value: 'daily', label: 'Daily' },
  { value: 'weekly', label: 'Weekly' },
  { value: 'monthly', label: 'Monthly' },
]
</script>

<template>
  <TSegmentedControl v-model="period" :options="periods" label="Period" />
</template>
