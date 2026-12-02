<script setup lang="ts">
import { shallowRef } from 'vue'
import { TFormField, TOtpInput } from 'tabler-vue'

const code = shallowRef('')
const completed = shallowRef('')
</script>

<template>
  <TFormField label="Verification code" hint="We sent a code to your phone.">
    <TOtpInput v-model="code" :groups="[3, 3]" @complete="(value) => (completed = value)" />
  </TFormField>
  <p v-if="completed" role="status">Completed code: {{ completed }}</p>
</template>
