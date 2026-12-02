<script setup lang="ts">
import { TTable, type TableColumn } from 'tabler-vue'

const columns: TableColumn[] = [
  { key: 'name', label: 'Fruit' },
  { key: 'amount', label: 'Amount', align: 'end', width: 120 },
]
const rows = [
  { id: 'pear', name: 'Pear', amount: 2 },
  { id: 'apple', name: 'Apple', amount: 4 },
]
</script>

<template>
  <TTable :columns="columns" :rows="rows" />
</template>
