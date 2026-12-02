<script setup lang="ts">
import { ref } from 'vue'
import { TFormField, TSelect, type TSelectOption } from 'tabler-vue'

const fruit = ref<string>()
const letter = ref('apple')
const fruits: TSelectOption[] = [
  { value: 'apple', label: 'Apple' },
  { value: 'pear', label: 'Pear', disabled: true },
  { value: 'plum', label: 'Plum' },
]
</script>

<template>
  <TFormField label="Fruit" feedback="Pick a fruit." :invalid="!fruit" required>
    <TSelect v-model="fruit" :options="fruits" placeholder="Pick a fruit" />
  </TFormField>

  <TSelect v-model="letter" aria-label="Fruit" size="sm">
    <option value="apple">Apple</option>
    <optgroup label="Stone fruit">
      <option value="plum">Plum</option>
    </optgroup>
  </TSelect>
</template>
