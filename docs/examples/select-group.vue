<script setup lang="ts">
import { ref } from 'vue'
import { TFormField, TSelectGroup, type TChoiceOption } from 'tabler-vue'

const plan = ref<string>()
const tags = ref<readonly string[]>([])
const plans: TChoiceOption[] = [
  { value: 'free', label: 'Free', description: 'For one person.' },
  { value: 'team', label: 'Team', description: 'Up to ten people.' },
  { value: 'old', label: 'Legacy', disabled: true },
]
const languages: TChoiceOption[] = [
  { value: 'html', label: 'HTML' },
  { value: 'css', label: 'CSS' },
  { value: 'js', label: 'JavaScript' },
]
</script>

<template>
  <TFormField feedback="Pick a plan." :invalid="!plan" required>
    <TSelectGroup v-model="plan" label="Plan" :options="plans" variant="boxes" vertical />
  </TFormField>
  <TSelectGroup v-model="tags" label="Languages" :options="languages" multiple variant="pills" />
</template>
