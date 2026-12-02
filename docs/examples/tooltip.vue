<script setup lang="ts">
import { TButton, TTooltip } from 'tabler-vue'
</script>

<template>
  <TTooltip text="Saves the draft without publishing it">
    <template #trigger>
      <TButton>Save</TButton>
    </template>
  </TTooltip>
</template>
