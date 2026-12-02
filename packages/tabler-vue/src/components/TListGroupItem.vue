<script setup lang="ts">
import { computed, useAttrs } from 'vue'
import type { TablerColor } from '../tokens/colors.js'
import { listGroupItemColors } from '../tokens/list-group.js'
import { disabledLinkAttrs } from './disabled-link.js'

defineOptions({ inheritAttrs: false })
const props = withDefaults(
  defineProps<{
    as?: 'div' | 'a' | 'button' | undefined
    active?: boolean | undefined
    disabled?: boolean | undefined
    color?: TablerColor | undefined
    type?: 'button' | 'submit' | 'reset' | undefined
  }>(),
  { as: 'div', type: 'button', active: false, disabled: false, color: undefined },
)
defineSlots<{ default?: () => unknown }>()
const attrs = useAttrs()
function boundAttrs() {
  return props.as === 'a' && props.disabled ? disabledLinkAttrs(attrs) : attrs
}
const colorClass = computed(() =>
  props.color && Object.hasOwn(listGroupItemColors, props.color)
    ? listGroupItemColors[props.color]
    : undefined,
)
</script>

<template>
  <component
    :is="as"
    class="list-group-item"
    :class="[colorClass, { 'list-group-item-action': as === 'a' || as === 'button', active, disabled }]"
    v-bind="boundAttrs()"
    :type="as === 'button' ? type : undefined"
    :disabled="as === 'button' && disabled ? true : undefined"
    :aria-current="active ? 'true' : $attrs['aria-current']"
    :aria-disabled="as !== 'button' && disabled ? 'true' : $attrs['aria-disabled']"
    :tabindex="as === 'a' && disabled ? -1 : $attrs.tabindex"
    ><slot
  /></component>
</template>
