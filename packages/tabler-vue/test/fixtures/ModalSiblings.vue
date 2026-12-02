<script setup lang="ts">
import type { Ref } from 'vue'
import { TModal } from '../../src/index'

const props = defineProps<{
  state: { open: Ref<boolean>; innerOpen: Ref<boolean>; nextOpen: Ref<boolean> }
}>()
const { open, innerOpen, nextOpen } = props.state

function replaceSibling() {
  innerOpen.value = false
  nextOpen.value = true
}
</script>

<template>
  <button id="opener" @click="open = true">Open outer</button>
  <TModal v-model:open="open" title="Outer">
    <button id="open-inner" @click="innerOpen = true">Open sibling</button>
  </TModal>
  <TModal v-model:open="innerOpen" title="Inner">
    <button id="inner-first">First sibling action</button>
    <button id="open-next" @click="replaceSibling">Replace sibling</button>
  </TModal>
  <TModal v-model:open="nextOpen" title="Next" initial-focus="#c-second">
    <button id="c-first">First next action</button>
    <button id="c-second">Second next action</button>
  </TModal>
</template>
