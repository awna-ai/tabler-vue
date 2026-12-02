<script setup lang="ts">
import { computed } from 'vue'
import { useTablerVue } from '../config/inject.js'
import { alertColors } from '../tokens/alert.js'
import type { TablerColor } from '../tokens/colors.js'
import { headingTags, type HeadingLevel } from '../tokens/heading.js'

const props = withDefaults(
  defineProps<{
    color?: TablerColor | undefined
    important?: boolean | undefined
    title?: string | undefined
    level?: HeadingLevel | undefined
    dismissible?: boolean | undefined
  }>(),
  { color: undefined, important: false, title: undefined, level: 4, dismissible: false },
)
const open = defineModel<boolean>('open', { default: true })
defineSlots<{
  default?: () => unknown
  title?: () => unknown
  icon?: () => unknown
}>()
const { locale } = useTablerVue()
const titleText = computed(() => (typeof props.title === 'string' ? props.title.trim() : ''))
const tag = computed(() =>
  Object.hasOwn(headingTags, props.level) ? headingTags[props.level] : headingTags[4],
)
const colorClass = computed(() =>
  props.color && Object.hasOwn(alertColors, props.color) ? alertColors[props.color] : undefined,
)
</script>

<template>
  <div
    v-if="open"
    class="alert"
    :class="[colorClass, { 'alert-important': important, 'alert-dismissible': dismissible }]"
  >
    <div v-if="$slots.icon" class="alert-icon" aria-hidden="true"><slot name="icon" /></div>
    <component :is="tag" v-if="titleText || $slots.title" class="alert-heading"
      ><slot name="title">{{ titleText }}</slot></component
    >
    <div v-if="(titleText || $slots.title) && $slots.default" class="alert-description"><slot /></div>
    <slot v-else />
    <button
      v-if="dismissible"
      class="btn-close"
      type="button"
      :aria-label="locale.close"
      @click="open = false"
    />
  </div>
</template>
