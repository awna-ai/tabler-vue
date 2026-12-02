<script setup lang="ts">
import { ref } from 'vue'
import { TFormField, TRadio, type TChoiceOption } from 'tabler-vue'

const size = ref<string>()
const sizes: TChoiceOption[] = [
  { value: 'sm', label: 'Small' },
  { value: 'md', label: 'Medium', description: 'Most people pick this one.' },
  { value: 'lg', label: 'Large', disabled: true },
]
</script>

<template>
  <TFormField feedback="Pick a size." :invalid="!size" required>
    <TRadio v-model="size" label="Size" :options="sizes" />
  </TFormField>
</template>
