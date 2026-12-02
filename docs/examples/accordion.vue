<script setup lang="ts">
import { ref } from 'vue'
import { TAccordion, type TAccordionItem } from 'tabler-vue'

const open = ref<string | undefined>('shipping')
const sections: TAccordionItem[] = [
  { value: 'shipping', title: 'When does my order ship?' },
  { value: 'returns', title: 'How do I return an item?' },
  { value: 'warranty', title: 'Is there a warranty?', disabled: true },
]
</script>

<template>
  <TAccordion v-model="open" :items="sections">
    <template #panel="{ item }">
      <p v-if="item.value === 'shipping'">Within two working days.</p>
      <p v-else-if="item.value === 'returns'">Within 30 days, from your account page.</p>
    </template>
  </TAccordion>
</template>
