<script setup lang="ts">
import { TStatTile } from 'tabler-vue'
</script>

<template>
  <TStatTile
    label="Revenue"
    value="$1,234.50"
    sub="This month"
    tone="blue"
    :change="{ text: '+8%', tone: 'green' }"
  />
</template>
