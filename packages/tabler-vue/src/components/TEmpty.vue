<script setup lang="ts">
import { computed } from 'vue'
import { useTablerVue } from '../config/inject.js'

const props = defineProps<{
  title?: string | undefined
  subtitle?: string | undefined
  header?: string | undefined
  bordered?: boolean | undefined
}>()
defineSlots<{
  header?: () => unknown
  icon?: () => unknown
  illustration?: () => unknown
  title?: () => unknown
  subtitle?: () => unknown
  action?: () => unknown
}>()
const { locale } = useTablerVue()
const titleText = computed(() => (typeof props.title === 'string' ? props.title.trim() : ''))
const subtitleText = computed(() => (typeof props.subtitle === 'string' ? props.subtitle.trim() : ''))
const headerText = computed(() => (typeof props.header === 'string' ? props.header.trim() : ''))
</script>

<template>
  <div class="empty" :class="{ 'empty-bordered': bordered }">
    <div v-if="$slots.header || headerText" class="empty-header">
      <slot name="header">{{ headerText }}</slot>
    </div>
    <div v-if="$slots.icon" class="empty-icon" aria-hidden="true"><slot name="icon" /></div>
    <div v-if="$slots.illustration" class="empty-img"><slot name="illustration" /></div>
    <p class="empty-title">
      <slot name="title">{{ titleText || locale.noResults }}</slot>
    </p>
    <p v-if="$slots.subtitle || subtitleText" class="empty-subtitle text-secondary">
      <slot name="subtitle">{{ subtitleText }}</slot>
    </p>
    <div v-if="$slots.action" class="empty-action"><slot name="action" /></div>
  </div>
</template>
