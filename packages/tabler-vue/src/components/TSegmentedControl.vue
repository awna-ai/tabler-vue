<script setup lang="ts">
import { computed } from 'vue'
import { RovingFocusGroup, RovingFocusItem } from 'reka-ui'
import type { TablerSize } from '../tokens/sizes.js'
import { segmentedSizes, type TSegmentedOption } from '../tokens/segmented-control.js'

const props = withDefaults(
  defineProps<{
    options: readonly TSegmentedOption[]
    label: string
    size?: TablerSize | undefined
    vertical?: boolean | undefined
    fill?: boolean | undefined
    disabled?: boolean | undefined
  }>(),
  { size: 'md', vertical: false, fill: false, disabled: false },
)
const model = defineModel<string | undefined>()
defineSlots<{
  option?: (props: { option: TSegmentedOption; checked: boolean }) => unknown
}>()

// A single choice is a radio group on Reka's roving focus (the one Tabs use): Tab enters on the checked option, or the
// first, and arrow keys in either axis move between options, skipping disabled ones and wrapping.
// A disabled option is a disabled button, which neither takes a press nor focus, so `choose` never sees one.
const off = (option: TSegmentedOption) => props.disabled || option.disabled === true
function choose(option: TSegmentedOption): void {
  if (option.value !== model.value) model.value = option.value
}

// As native radios do, the option an arrow key moves to is checked. Reka moves focus in a microtask after the option's
// own keydown listener, before any keyup, so the flag is set in the capture phase and read on focus.
const arrows = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']
let arrowDown = false
function onKeydown(event: KeyboardEvent): void {
  arrowDown = arrows.includes(event.key)
}
function onKeyup(): void {
  arrowDown = false
}
// Focus that leaves the group before the arrow's keyup clears the flag too.
function onFocusout(event: FocusEvent): void {
  const into = event.relatedTarget
  if (!(into instanceof Node) || !(event.currentTarget as HTMLElement).contains(into)) arrowDown = false
}
function onFocus(option: TSegmentedOption): void {
  if (arrowDown) choose(option)
}
const groupClass = computed(() => [
  // A size outside the map reads `undefined` or a prototype member, and Vue's class binding drops either.
  segmentedSizes[props.size],
  props.vertical ? 'nav-segmented-vertical' : '',
  props.fill ? 'w-100' : '',
])
</script>

<template>
  <RovingFocusGroup
    as="div"
    loop
    role="radiogroup"
    class="nav nav-segmented"
    :class="groupClass"
    :aria-label="label"
    @keydown.capture="onKeydown"
    @keyup="onKeyup"
    @focusout="onFocusout"
  >
    <RovingFocusItem
      v-for="option in options"
      :key="option.value"
      as="button"
      type="button"
      role="radio"
      class="nav-link"
      :class="{ active: option.value === model }"
      :aria-checked="option.value === model ? 'true' : 'false'"
      :active="option.value === model"
      :focusable="!off(option)"
      :disabled="off(option)"
      @click="choose(option)"
      @focus="onFocus(option)"
    >
      <slot name="option" :option="option" :checked="option.value === model">{{ option.label }}</slot>
    </RovingFocusItem>
  </RovingFocusGroup>
</template>
