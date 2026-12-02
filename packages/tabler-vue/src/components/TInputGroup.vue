<script setup lang="ts">
import { computed } from 'vue'
import type { TablerSize } from '../tokens/sizes.js'
import { inputGroupSizes } from '../tokens/form.js'

const props = withDefaults(
  defineProps<{
    prepend?: string | undefined
    append?: string | undefined
    flat?: boolean | undefined
    size?: TablerSize | undefined
  }>(),
  { prepend: undefined, append: undefined, flat: false, size: 'md' },
)
// The slots' content is placed straight inside the group, as Tabler's markup has it: a button is a direct child, and
// text or an icon goes in a `TInputGroupText`.
defineSlots<{
  default?: () => unknown
  prepend?: () => unknown
  append?: () => unknown
}>()

const groupClass = computed(() => [
  'input-group',
  Object.hasOwn(inputGroupSizes, props.size) ? inputGroupSizes[props.size] : inputGroupSizes.md,
  props.flat ? 'input-group-flat' : '',
])
</script>

<template>
  <div :class="groupClass">
    <slot name="prepend">
      <span v-if="prepend" class="input-group-text">{{ prepend }}</span>
    </slot>
    <slot />
    <slot name="append">
      <span v-if="append" class="input-group-text">{{ append }}</span>
    </slot>
  </div>
</template>
