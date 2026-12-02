<script setup lang="ts">
import { ref } from 'vue'
import { TFormField, TTextarea, vAutosize } from 'tabler-vue'

const notes = ref('')
</script>

<template>
  <TFormField label="Notes">
    <TTextarea v-model="notes" v-autosize :rows="2" />
  </TFormField>
</template>
