<script setup lang="ts">
import { computed } from 'vue'
import { useTablerVue } from '../config/inject.js'
import { format } from '../config/format.js'

const props = defineProps<{
  label?: string | undefined
  removable?: boolean | undefined
  removeLabel?: string | undefined
}>()
defineSlots<{ default?: () => unknown }>()
const emit = defineEmits<{ remove: [] }>()
const { locale } = useTablerVue()
const text = computed(() => (typeof props.label === 'string' ? props.label.trim() : ''))
const name = computed(() => {
  if (typeof props.removeLabel === 'string' && props.removeLabel.trim()) return props.removeLabel.trim()
  if (text.value) return format(locale.value.removeTag, { label: text.value })
  return locale.value.remove
})
</script>

<template>
  <span class="tag">
    <slot>{{ text }}</slot>
    <button v-if="removable" class="btn-close" type="button" :aria-label="name" @click="emit('remove')" />
  </span>
</template>
