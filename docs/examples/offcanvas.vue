<script setup lang="ts">
import { ref } from 'vue'
import { TOffcanvas } from 'tabler-vue'

const open = ref(false)
</script>

<template>
  <button @click="open = !open">Toggle settings</button>
  <TOffcanvas v-model:open="open" title="Settings" :width="320">
    <p>Choose your display preferences.</p>
    <template #footer="{ close }">
      <button type="button" class="btn" @click="close">Done</button>
    </template>
  </TOffcanvas>
</template>
