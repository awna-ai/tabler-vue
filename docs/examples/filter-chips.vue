<script setup lang="ts">
import { ref } from 'vue'
import { TFilterChips, type FilterClause, type FilterField } from 'tabler-vue'

const filters = ref<FilterClause[]>([])
const fields: FilterField[] = [
  { key: 'name', label: 'Name', type: 'text' },
  { key: 'amount', label: 'Amount', type: 'number' },
  { key: 'created', label: 'Created', type: 'date' },
  {
    key: 'status',
    label: 'Status',
    type: 'enum',
    options: [
      { value: 'draft', label: 'Draft' },
      { value: 'ready', label: 'Ready' },
    ],
  },
  { key: 'archived', label: 'Archived', type: 'presence' },
]
</script>

<template>
  <TFilterChips v-model="filters" :fields="fields" />
</template>
