<script setup lang="ts">
import {
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuPortal,
  DropdownMenuRoot,
  DropdownMenuTrigger,
} from 'reka-ui'
import { ref } from 'vue'
import { useOverlayLayer } from '../../src/layer/layer'

withDefaults(defineProps<{ items: string[]; label?: string }>(), { label: 'Actions' })
const emit = defineEmits<{ select: [item: string] }>()
const open = ref(false)
const layer = useOverlayLayer()
</script>

<template>
  <!-- Bootstrap dropdowns neither hide the page nor trap focus; Reka's modal mode aria-hides the focusable trigger. -->
  <DropdownMenuRoot v-model:open="open" :modal="false">
    <DropdownMenuTrigger as-child>
      <button type="button" class="btn dropdown-toggle" :class="{ show: open }">{{ label }}</button>
    </DropdownMenuTrigger>
    <DropdownMenuPortal :to="layer">
      <!-- Reka positions the wrapper; relative content gives it dimensions instead of Tabler's absolute positioning. -->
      <DropdownMenuContent
        class="dropdown-menu"
        :class="{ show: open }"
        style="position: relative"
        align="start"
        :side-offset="4"
        :collision-padding="8"
      >
        <DropdownMenuItem
          v-for="item in items"
          :key="item"
          class="dropdown-item"
          @select="emit('select', item)"
        >
          {{ item }}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenuPortal>
  </DropdownMenuRoot>
</template>
