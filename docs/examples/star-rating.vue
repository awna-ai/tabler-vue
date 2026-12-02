<script setup lang="ts">
import { TStarRating } from 'tabler-vue'
</script>

<template>
  <TStarRating :value="3.5" />
  <TStarRating :value="7" :max="10" color="orange" label="Reviews: seven of ten" />
</template>
