<script setup lang="ts">
import { TButton, TPopover } from 'tabler-vue'
</script>

<template>
  <TPopover title="Shipping" content="Orders leave the warehouse within two working days.">
    <template #trigger>
      <TButton>Shipping details</TButton>
    </template>
  </TPopover>
</template>
