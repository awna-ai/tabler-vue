<script setup lang="ts">
import { computed, ref } from 'vue'
import { TFileInput, TFormField } from 'tabler-vue'

const scans = ref<readonly File[]>([])
const tooLarge = computed(() => scans.value.some((file) => file.size > 5_000_000))
</script>

<template>
  <TFormField
    label="Scans"
    hint="PDF or images, up to 5 MB each."
    feedback="A file is too large."
    :invalid="tooLarge"
  >
    <TFileInput v-model="scans" multiple accept="application/pdf,image/*" />
  </TFormField>
</template>
