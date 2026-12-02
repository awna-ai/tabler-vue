<script setup lang="ts">
import { ref } from 'vue'
import { TButton, TFormField, TInput, TInputGroup, TInputGroupText } from 'tabler-vue'

const user = ref('')
const site = ref('tabler')
const query = ref('')
</script>

<template>
  <TFormField label="Username" feedback="That name is taken." :invalid="user === 'admin'">
    <TInputGroup prepend="@">
      <TInput v-model="user" />
    </TInputGroup>
  </TFormField>

  <TFormField label="Site">
    <TInputGroup prepend="www." append=".io" flat>
      <TInput v-model="site" class="ps-0" />
    </TInputGroup>
  </TFormField>

  <TInputGroup size="sm">
    <template #prepend>
      <TInputGroupText
        ><svg aria-hidden="true" width="16" height="16"><!-- an icon --></svg></TInputGroupText
      >
    </template>
    <TInput v-model="query" aria-label="Search" />
    <template #append>
      <TButton>Go</TButton>
    </template>
  </TInputGroup>
</template>
