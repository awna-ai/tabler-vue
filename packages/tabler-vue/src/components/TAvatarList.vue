<script setup lang="ts">
import { computed } from 'vue'
import { avatarListSizes, type AvatarSize } from '../tokens/avatar.js'
import { useTablerVue } from '../config/inject.js'
import { format } from '../config/format.js'

const props = defineProps<{
  stacked?: boolean | undefined
  size?: AvatarSize | undefined
  overflow?: number | undefined
}>()
defineSlots<{ default?: () => unknown }>()
const { locale } = useTablerVue()
const sizeClass = computed(() =>
  props.size && Object.hasOwn(avatarListSizes, props.size) ? avatarListSizes[props.size] : undefined,
)
const count = computed(() =>
  typeof props.overflow === 'number' && Number.isFinite(props.overflow) && props.overflow >= 1
    ? Math.floor(props.overflow)
    : undefined,
)
</script>

<template>
  <div class="avatar-list" :class="[sizeClass, { 'avatar-list-stacked': stacked }]">
    <slot />
    <span
      v-if="count !== undefined"
      class="avatar"
      role="img"
      :aria-label="format(locale.avatarOverflow, { count })"
      >+{{ count }}</span
    >
  </div>
</template>
