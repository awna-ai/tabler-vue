<script setup lang="ts">
import { ref } from 'vue'
import { TSwitchIcon } from 'tabler-vue'

const liked = ref(false)
</script>

<template>
  <TSwitchIcon v-model="liked" label="Like" variant="scale">
    <template #off>
      <svg
        class="icon text-secondary"
        aria-hidden="true"
        width="24"
        height="24"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="2"
        stroke-linecap="round"
        stroke-linejoin="round"
      >
        <path d="M19.5 12.572l-7.5 7.428l-7.5 -7.428a5 5 0 1 1 7.5 -6.566a5 5 0 1 1 7.5 6.572" />
      </svg>
    </template>
    <template #on>
      <svg
        class="icon text-red"
        aria-hidden="true"
        width="24"
        height="24"
        viewBox="0 0 24 24"
        fill="currentColor"
      >
        <path d="M19.5 12.572l-7.5 7.428l-7.5 -7.428a5 5 0 1 1 7.5 -6.566a5 5 0 1 1 7.5 6.572" />
      </svg>
    </template>
  </TSwitchIcon>
</template>
