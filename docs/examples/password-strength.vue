<script setup lang="ts">
import { shallowRef } from 'vue'
import { TFormField, TPasswordStrength, type TPasswordStrengthLevel } from 'tabler-vue'

const password = shallowRef('')
const level = shallowRef<TPasswordStrengthLevel | null>(null)
</script>

<template>
  <TFormField label="New password" hint="At least 8 characters.">
    <TPasswordStrength v-model="password" name="password" @strength="(next) => (level = next)" />
  </TFormField>
</template>
