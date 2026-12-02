<script setup lang="ts">
import { TPageHeader, TButton } from 'tabler-vue'
</script>

<template>
  <TPageHeader title="Invoices" pretitle="Overview" subtitle="Open invoices" :level="1">
    <template #actions>
      <TButton>Create invoice</TButton>
    </template>
  </TPageHeader>
</template>
