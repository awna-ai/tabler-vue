<script setup lang="ts">
import { ref } from 'vue'
import { TColorInput, TFormField, type TColorInputOption } from 'tabler-vue'

const theme = ref<string>('ocean')
const labels = ref<readonly string[]>([])
const themes: TColorInputOption[] = [
  { value: 'ocean', label: 'Ocean', color: 'blue' },
  { value: 'forest', label: 'Forest', color: 'green' },
  { value: 'snow', label: 'Snow', color: 'white' },
]
const colours: TColorInputOption[] = [
  { value: 'urgent', label: 'Urgent: red', color: 'red' },
  { value: 'later', label: 'Later: yellow', color: 'yellow' },
]
</script>

<template>
  <TFormField required>
    <TColorInput v-model="theme" label="Theme" :options="themes" rounded />
  </TFormField>
  <TColorInput v-model="labels" label="Labels" :options="colours" multiple />
</template>
