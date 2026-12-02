<script setup lang="ts">
import { TSpinner, TButton } from 'tabler-vue'
</script>

<template>
  <section aria-busy="true">
    <TSpinner label="Loading projects" />
  </section>
  <TButton><TSpinner size="sm" decorative /> Save</TButton>
</template>
