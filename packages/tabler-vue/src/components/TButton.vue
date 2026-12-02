<script setup lang="ts">
import { computed, useAttrs } from 'vue'
import { disabledLinkAttrs } from './disabled-link.js'
import type { TablerColor } from '../tokens/colors.js'
import type { TablerSize } from '../tokens/sizes.js'
import { buttonColors, buttonSizes, buttonShapes } from '../tokens/button.js'
import type { ButtonVariant } from '../tokens/button.js'

defineOptions({ inheritAttrs: false })

interface Props {
  as?: 'button' | 'a'
  color?: TablerColor
  variant?: ButtonVariant
  size?: TablerSize
  shape?: 'pill' | 'square'
  loading?: boolean
  disabled?: boolean
  type?: 'button' | 'submit' | 'reset'
}

const props = withDefaults(defineProps<Props>(), {
  as: 'button',
  variant: 'solid',
  size: 'md',
  type: 'button',
})

defineSlots<{ default?: () => unknown }>()

const isDisabled = computed(() => props.disabled || props.loading)
const attrs = useAttrs()
function boundAttrs() {
  if (props.as !== 'a' || !isDisabled.value) return attrs

  return disabledLinkAttrs(attrs)
}
</script>

<template>
  <component
    :is="as"
    class="btn"
    :class="[
      color && Object.hasOwn(buttonColors, variant) && Object.hasOwn(buttonColors[variant], color)
        ? buttonColors[variant][color]
        : undefined,
      buttonSizes[size],
      shape && buttonShapes[shape],
      { 'btn-loading': loading, disabled: as === 'a' && isDisabled },
    ]"
    v-bind="boundAttrs()"
    :type="as === 'button' ? type : undefined"
    :disabled="as === 'button' && isDisabled ? true : undefined"
    :aria-busy="loading ? 'true' : $attrs['aria-busy']"
    :aria-disabled="as === 'a' && isDisabled ? 'true' : $attrs['aria-disabled']"
    :tabindex="as === 'a' && isDisabled ? -1 : $attrs.tabindex"
  >
    <slot />
  </component>
</template>
