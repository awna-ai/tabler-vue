<script setup lang="ts">
import { ref } from 'vue'
import { TDatepicker, TFormField } from 'tabler-vue'

defineOptions({ name: 'DatepickerExample' })

const start = ref<string | null>('2026-03-14')
const days = ref<string[]>([])
</script>

<template>
  <TFormField label="Start date" hint="The first day of the trip">
    <TDatepicker v-model="start" format="DD.MM.YYYY" min="2026-01-01" />
  </TFormField>
  <TFormField label="Days off">
    <TDatepicker v-model="days" mode="range" />
  </TFormField>
</template>
