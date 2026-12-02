<script setup lang="ts">
import { ref } from 'vue'
import { TAlert } from 'tabler-vue'

const open = ref(true)
</script>

<template>
  <TAlert v-model:open="open" color="danger" title="Upload failed" dismissible> Try again. </TAlert>
</template>
