<script setup lang="ts">
import { TBreadcrumb } from 'tabler-vue'
</script>

<template>
  <TBreadcrumb
    :items="[
      { label: 'Home', href: '#' },
      { label: 'Library', href: '#' },
      { label: 'Data', href: '#' },
    ]"
    separator="arrows"
  />
</template>
