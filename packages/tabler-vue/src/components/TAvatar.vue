<script setup lang="ts">
import { computed } from 'vue'
import { avatarSizes, avatarShapes, type AvatarSize, type AvatarShape } from '../tokens/avatar.js'
import { backgroundColors } from '../tokens/background.js'
import type { TablerColor } from '../tokens/colors.js'
import { cssUrl } from './css-url.js'

const props = withDefaults(
  defineProps<{
    as?: 'span' | 'a' | undefined
    src?: string | undefined
    initials?: string | undefined
    label?: string | undefined
    size?: AvatarSize | undefined
    shape?: AvatarShape | undefined
    status?: TablerColor | undefined
  }>(),
  {
    as: 'span',
    src: undefined,
    initials: undefined,
    label: undefined,
    size: undefined,
    shape: 'circle',
    status: undefined,
  },
)
defineSlots<{ default?: () => unknown }>()
const tag = computed(() => (props.as === 'a' ? 'a' : 'span'))
const imageStyle = computed(() =>
  typeof props.src === 'string' && props.src.trim() ? { backgroundImage: cssUrl(props.src) } : undefined,
)
const name = computed(() =>
  typeof props.label === 'string' && props.label.trim() ? props.label.trim() : undefined,
)
const text = computed(() => (typeof props.initials === 'string' ? props.initials.trim() : ''))
const sizeClass = computed(() =>
  props.size && Object.hasOwn(avatarSizes, props.size) ? avatarSizes[props.size] : undefined,
)
const shapeClass = computed(() =>
  Object.hasOwn(avatarShapes, props.shape) ? avatarShapes[props.shape] : avatarShapes.circle,
)
const statusClass = computed(() =>
  props.status && Object.hasOwn(backgroundColors, props.status) ? backgroundColors[props.status] : undefined,
)
</script>

<template>
  <component
    :is="tag"
    class="avatar"
    :class="[sizeClass, shapeClass]"
    :style="imageStyle"
    :role="name && tag === 'span' ? 'img' : undefined"
    :aria-label="tag === 'span' ? name : undefined"
  >
    <slot
      ><template v-if="!imageStyle">{{ text }}</template></slot
    >
    <span v-if="tag === 'a' && name" class="visually-hidden">{{ ' ' + name }}</span>
    <span v-if="statusClass" class="badge" :class="statusClass" aria-hidden="true" />
  </component>
</template>
