<script setup lang="ts">
import { DropdownMenuLabel } from 'reka-ui'

defineSlots<{ default?(): unknown }>()
</script>

<template>
  <DropdownMenuLabel class="dropdown-header"><slot /></DropdownMenuLabel>
</template>
