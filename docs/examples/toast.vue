<script setup lang="ts">
import { ref } from 'vue'
import { TToast } from 'tabler-vue'

const open = ref(false)
</script>

<template>
  <button @click="open = true">Save</button>
  <TToast v-model:open="open" title="Drafts" meta="just now" message="Saved 3 drafts." color="success" />
</template>
