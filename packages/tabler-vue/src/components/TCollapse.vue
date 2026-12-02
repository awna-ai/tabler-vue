<script setup lang="ts">
import { useId } from 'vue'
import { CollapsibleRoot, CollapsibleTrigger } from 'reka-ui'
import CollapsePanel from './CollapsePanel.vue'

withDefaults(defineProps<{ disabled?: boolean | undefined }>(), { disabled: false })
const open = defineModel<boolean>({ default: false })
defineSlots<{
  trigger?: (props: { open: boolean }) => unknown
  default?: (props: { open: boolean }) => unknown
}>()

// The panel is the library's own (Reka's content would race the height transition), so the trigger is told its id.
const panelId = useId()
</script>

<template>
  <CollapsibleRoot v-model:open="open" :disabled="disabled">
    <CollapsibleTrigger v-if="$slots.trigger" as-child :aria-controls="panelId">
      <slot name="trigger" :open="open" />
    </CollapsibleTrigger>
    <CollapsePanel :id="panelId" :open="open"><slot :open="open" /></CollapsePanel>
  </CollapsibleRoot>
</template>
