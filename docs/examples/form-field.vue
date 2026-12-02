<script setup lang="ts">
import { computed, ref } from 'vue'
import { TFormField, TInput } from 'tabler-vue'

const email = ref('')
const touched = ref(false)
const invalid = computed(() => touched.value && !email.value.includes('@'))
</script>

<template>
  <TFormField
    label="Email address"
    hint="We'll never share your email with anyone else."
    feedback="Enter an email address."
    :invalid="invalid"
    required
  >
    <TInput v-model="email" type="email" @blur="touched = true" />
  </TFormField>
</template>
