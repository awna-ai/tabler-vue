<script setup lang="ts">
import { ref } from 'vue'
import { TConfirm } from 'tabler-vue'

const open = ref(false)
const busy = ref(false)
const error = ref('')

async function deleteDrafts() {
  busy.value = true
  error.value = ''
  try {
    await new Promise((resolve) => setTimeout(resolve, 500))
    open.value = false
  } catch {
    error.value = 'Could not delete. Please try again.'
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <button @click="open = true">Delete drafts</button>
  <TConfirm
    v-model:open="open"
    title="Delete 3 drafts?"
    message="These drafts will be deleted."
    confirm-label="Delete drafts"
    tone="danger"
    :busy="busy"
    :error="error"
    @confirm="deleteDrafts"
  />
</template>
