<script setup lang="ts">
import { computed } from 'vue'
import type { TablerColor } from '../tokens/colors.js'
import { timelineIconColors, timelineHeadingTags, type TimelineHeadingLevel } from '../tokens/timeline.js'

const props = withDefaults(
  defineProps<{
    title?: string | undefined
    time?: string | undefined
    datetime?: string | undefined
    description?: string | undefined
    color?: TablerColor | undefined
    level?: TimelineHeadingLevel | undefined
  }>(),
  {
    level: 3,
    title: undefined,
    time: undefined,
    datetime: undefined,
    description: undefined,
    color: undefined,
  },
)
defineSlots<{
  icon?: () => unknown
  title?: () => unknown
  time?: () => unknown
  default?: () => unknown
}>()
const colorClass = computed(() =>
  props.color && Object.hasOwn(timelineIconColors, props.color) ? timelineIconColors[props.color] : undefined,
)
const tag = computed(() =>
  Object.hasOwn(timelineHeadingTags, props.level) ? timelineHeadingTags[props.level] : timelineHeadingTags[3],
)
</script>

<template>
  <li class="timeline-event">
    <div v-if="$slots.icon" class="timeline-event-icon" :class="colorClass" aria-hidden="true">
      <slot name="icon" />
    </div>
    <div class="card timeline-event-card">
      <div class="card-body">
        <div v-if="time || $slots.time" class="text-secondary float-end">
          <time v-if="datetime" :datetime="datetime"
            ><slot name="time">{{ time }}</slot></time
          >
          <slot v-else name="time">{{ time }}</slot>
        </div>
        <component :is="tag" v-if="title || $slots.title" class="h4"
          ><slot name="title">{{ title }}</slot></component
        >
        <p v-if="description" class="text-secondary">{{ description }}</p>
        <slot />
      </div>
    </div>
  </li>
</template>
