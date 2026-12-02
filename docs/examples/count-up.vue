<script setup lang="ts">
import { TCountUp } from 'tabler-vue'
</script>

<template>
  <div class="h1"><TCountUp :value="78420" prefix="$" /></div>
  <div class="h3"><TCountUp :value="208" format="time" /></div>
</template>
