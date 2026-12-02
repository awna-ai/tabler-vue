<script setup lang="ts">
import { ref } from 'vue'
import { TSwitch } from 'tabler-vue'

const notify = ref(true)
</script>

<template>
  <TSwitch v-model="notify" label="Email notifications" description="A summary once a day." />
</template>
