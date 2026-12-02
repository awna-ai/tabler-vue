<script setup lang="ts">
import { ref } from 'vue'
import TDropdown from './TDropdown.vue'
import TDropdownItem from './TDropdownItem.vue'
import type { RowActionItem } from './row-actions.js'
import type { DropdownAlign } from '../tokens/dropdown.js'

defineOptions({ inheritAttrs: false })
withDefaults(defineProps<{ label: string; items: readonly RowActionItem[]; align?: DropdownAlign }>(), {
  align: 'end',
})
const emit = defineEmits<{ select: [key: string] }>()
defineSlots<{ icon?(): unknown }>()
const open = ref(false)
</script>

<template>
  <TDropdown v-model:open="open" :align="align">
    <template #trigger>
      <button v-bind="$attrs" type="button" class="btn btn-action" :aria-label="label">
        <slot name="icon">
          <svg
            class="icon"
            width="24"
            height="24"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            stroke-linecap="round"
            stroke-linejoin="round"
            aria-hidden="true"
            focusable="false"
          >
            <circle r="1" cx="12" cy="5" />
            <circle r="1" cx="12" cy="12" />
            <circle r="1" cx="12" cy="19" />
          </svg>
        </slot>
      </button>
    </template>
    <TDropdownItem
      v-for="item in items"
      :key="item.key"
      :disabled="item.disabled"
      :hint="item.hint"
      :tone="item.tone"
      @select="emit('select', item.key)"
    >
      {{ item.label }}
    </TDropdownItem>
  </TDropdown>
</template>
