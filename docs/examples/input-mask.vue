<script setup lang="ts">
import { ref } from 'vue'
import { TFormField, TInput, vInputMask } from 'tabler-vue'

const phone = ref('')
</script>

<template>
  <TFormField label="Phone">
    <TInput v-model="phone" v-input-mask="'(000) 000-0000'" placeholder="(000) 000-0000" />
  </TFormField>
</template>
