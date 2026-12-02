<script setup lang="ts">
import { ref } from 'vue'
import { TButton, TCollapse } from 'tabler-vue'

const open = ref(false)
</script>

<template>
  <TCollapse v-model="open">
    <template #trigger="{ open: expanded }">
      <TButton>{{ expanded ? 'Hide details' : 'Show details' }}</TButton>
    </template>
    <div class="card card-body">The shipment leaves the warehouse within two working days.</div>
  </TCollapse>
</template>
