<script setup lang="ts">
import { ref } from 'vue'
import { TCheck, TFormField, type TChoiceOption } from 'tabler-vue'

const remember = ref(false)
const toppings = ref<string[]>([])
const options: TChoiceOption[] = [
  { value: 'cheese', label: 'Cheese' },
  { value: 'olives', label: 'Olives', description: 'Green and black.' },
  { value: 'onion', label: 'Onion', disabled: true },
]
</script>

<template>
  <TCheck v-model="remember" label="Remember me" />

  <TFormField hint="Pick any." feedback="Pick at least one." :invalid="toppings.length === 0">
    <TCheck v-model="toppings" label="Toppings" :options="options" inline />
  </TFormField>
</template>
