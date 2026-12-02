<script setup lang="ts">
import { ref } from 'vue'
import { TFormField, TRange } from 'tabler-vue'

const volume = ref(40)
</script>

<template>
  <TFormField label="Volume" :hint="`${volume} of 100`">
    <TRange v-model="volume" :min="0" :max="100" :step="10" />
  </TFormField>
</template>
