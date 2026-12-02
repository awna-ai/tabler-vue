<script setup lang="ts">
import { ref } from 'vue'
import { TPagination } from 'tabler-vue'

const page = ref(1)
const pageSize = ref(20)
</script>

<template>
  <TPagination v-model:page="page" v-model:page-size="pageSize" :total="95" />
</template>
