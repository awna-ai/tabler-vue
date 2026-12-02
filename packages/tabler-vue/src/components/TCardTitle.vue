<script setup lang="ts">
import { computed } from 'vue'
import { headingTags, type HeadingLevel } from '../tokens/heading.js'

const props = withDefaults(
  defineProps<{
    level?: HeadingLevel | undefined
    subtitle?: string | undefined
  }>(),
  { level: 3, subtitle: undefined },
)
defineSlots<{
  default?: () => unknown
  subtitle?: () => unknown
}>()
const tag = computed(() =>
  Object.hasOwn(headingTags, props.level) ? headingTags[props.level] : headingTags[3],
)
</script>

<template>
  <component :is="tag" class="card-title">
    <slot />
    <template v-if="(typeof subtitle === 'string' && subtitle.trim()) || $slots.subtitle">
      {{ ' '
      }}<span class="card-subtitle"
        ><slot name="subtitle">{{ subtitle }}</slot></span
      >
    </template>
  </component>
</template>
