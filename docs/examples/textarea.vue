<script setup lang="ts">
import { ref } from 'vue'
import { TFormField, TTextarea } from 'tabler-vue'

const notes = ref('')
</script>

<template>
  <TFormField label="Notes" hint="Plain text only.">
    <TTextarea v-model="notes" :rows="6" />
  </TFormField>
</template>
