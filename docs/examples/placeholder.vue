<script setup lang="ts">
import { TSpinner, TPlaceholder } from 'tabler-vue'
</script>

<template>
  <section aria-busy="true">
    <TSpinner label="Loading projects" />
    <p>
      <TPlaceholder :width="7" animation="glow" />
      <TPlaceholder :width="4" animation="glow" />
      <TPlaceholder :width="6" animation="glow" />
    </p>
  </section>
</template>
