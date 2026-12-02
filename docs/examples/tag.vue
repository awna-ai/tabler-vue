<script setup lang="ts">
import { ref } from 'vue'
import { TTag, TTagList } from 'tabler-vue'

const labels = ref(['Storage', 'Design'])
function remove(label: string) {
  labels.value = labels.value.filter((value) => value !== label)
}
</script>

<template>
  <TTagList>
    <TTag v-for="label in labels" :key="label" :label="label" removable @remove="remove(label)" />
  </TTagList>
</template>
