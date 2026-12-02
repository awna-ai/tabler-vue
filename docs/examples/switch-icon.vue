<script setup lang="ts">
import { ref } from 'vue'
import { TSwitchIcon } from 'tabler-vue'

const liked = ref(false)
</script>

<template>
  <TSwitchIcon v-model="liked" label="Like" variant="scale">
    <template #off><span aria-hidden="true">♡</span></template>
    <template #on><span aria-hidden="true">♥</span></template>
  </TSwitchIcon>
</template>
