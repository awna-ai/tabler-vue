<script setup lang="ts">
import { ref } from 'vue'
import { TNavOverflow, type TNavOverflowItem } from 'tabler-vue'

const section = ref('overview')
const sections: TNavOverflowItem[] = [
  { value: 'overview', label: 'Overview', href: '#' },
  { value: 'activity', label: 'Activity', href: '#' },
  { value: 'members', label: 'Members', href: '#' },
  { value: 'billing', label: 'Billing', href: '#', disabled: true },
  { value: 'settings', label: 'Settings', href: '#' },
]
</script>

<template>
  <TNavOverflow v-model="section" :items="sections" label="Project sections" />
</template>
