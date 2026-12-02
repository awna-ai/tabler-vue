<script setup lang="ts">
import { computed, useId } from 'vue'
import { DropdownMenuItem } from 'reka-ui'
import type { TablerColor } from '../tokens/colors.js'
import { dropdownItemTones } from '../tokens/dropdown.js'

const props = defineProps<{
  disabled?: boolean | undefined
  tone?: TablerColor | undefined
  hint?: string | undefined
  active?: boolean | undefined
}>()
const emit = defineEmits<{ select: [event: Event] }>()
defineSlots<{ icon?(): unknown; default?(): unknown }>()
const hintId = useId()
const toneClass = computed(() =>
  props.tone && Object.hasOwn(dropdownItemTones, props.tone) ? dropdownItemTones[props.tone] : undefined,
)
</script>

<template>
  <DropdownMenuItem
    class="dropdown-item"
    :class="[toneClass, { disabled, active }]"
    :disabled="disabled"
    :aria-describedby="hint ? hintId : undefined"
    @select="emit('select', $event)"
  >
    <slot name="icon" />
    <span v-if="hint" class="d-flex flex-column">
      <span><slot /></span>
      <span :id="hintId" class="small text-secondary" aria-hidden="true">{{ hint }}</span>
    </span>
    <slot v-else />
  </DropdownMenuItem>
</template>
