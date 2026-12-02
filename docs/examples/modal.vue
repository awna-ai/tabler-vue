<script setup lang="ts">
import { ref } from 'vue'
import { TModal } from 'tabler-vue'

const open = ref(false)
</script>

<template>
  <button @click="open = true">Open settings</button>
  <TModal v-model:open="open" title="Settings">
    <p>Choose your display preferences.</p>
    <template #footer="{ close }">
      <button type="button" class="btn" @click="close">Done</button>
    </template>
  </TModal>
</template>
