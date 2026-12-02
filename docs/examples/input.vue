<script setup lang="ts">
import { ref } from 'vue'
import { TFormField, TInput } from 'tabler-vue'

const name = ref('')
</script>

<template>
  <TFormField label="Name">
    <TInput v-model="name" placeholder="Your name" />
  </TFormField>
</template>
