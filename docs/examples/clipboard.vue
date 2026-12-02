<script setup lang="ts">
import { TClipboard } from 'tabler-vue'

defineOptions({ name: 'ClipboardExample' })
</script>

<template>
  <code>npm install tabler-vue</code>
  <TClipboard text="npm install tabler-vue" color="primary" variant="outline" size="sm" />
</template>
