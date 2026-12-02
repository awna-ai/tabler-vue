<script setup lang="ts">
import { TEmpty, TButton } from 'tabler-vue'
</script>

<template>
  <TEmpty title="No projects yet" subtitle="Create a project" bordered>
    <template #illustration>
      <svg role="img" aria-label="Empty folder" viewBox="0 0 24 24" width="24" height="24">
        <circle cx="12" cy="12" r="6" />
      </svg>
    </template>
    <template #action><TButton>Create project</TButton></template>
  </TEmpty>
</template>
