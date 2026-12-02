<script setup lang="ts">
import { TButton, useConfetti } from 'tabler-vue'

const confetti = useConfetti({ count: 150 })
</script>

<template>
  <TButton color="primary" @click="confetti.burst()">Celebrate</TButton>
</template>
