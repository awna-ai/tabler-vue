<script setup lang="ts">
import { ref } from 'vue'
import { TSortable } from 'tabler-vue'

const tasks = ref([
  { id: 1, name: 'Write' },
  { id: 2, name: 'Review' },
  { id: 3, name: 'Ship' },
])
</script>

<template>
  <TSortable v-model="tasks" label="Tasks" tag="ul" variant="list-group">
    <template #item="{ item }">{{ item.name }}</template>
  </TSortable>
</template>
