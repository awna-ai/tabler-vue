<script setup lang="ts">
import { onBeforeUnmount, ref } from 'vue'
import { provideConfirm, type ConfirmOptions } from '../confirm/inject.js'
import TConfirm from './TConfirm.vue'

interface ConfirmRequest {
  id: number
  options: ConfirmOptions
  open: boolean
  settled: boolean
  resolve(value: boolean): void
}

defineSlots<{ default?(): unknown }>()
const requests = ref<ConfirmRequest[]>([])
let nextId = 0
let unmounted = false

function openNext() {
  // A settled request remains first until its backdrop has finished leaving.
  const first = requests.value[0]
  if (first && !first.settled) first.open = true
}

provideConfirm({
  request(options) {
    if (typeof document === 'undefined' || unmounted) return Promise.resolve(false)
    return new Promise<boolean>((resolve) => {
      requests.value.push({ id: nextId++, options, open: false, settled: false, resolve })
      openNext()
    })
  },
})

function settle(request: ConfirmRequest, answer: boolean) {
  if (request.settled) return
  request.settled = true
  request.open = false
  request.resolve(answer)
}

function closed(request: ConfirmRequest) {
  requests.value = requests.value.filter((candidate) => candidate.id !== request.id)
  openNext()
}

onBeforeUnmount(() => {
  unmounted = true
  for (const request of requests.value) settle(request, false)
})
</script>

<template>
  <slot />
  <TConfirm
    v-for="request in requests"
    :key="request.id"
    v-model:open="request.open"
    :title="request.options.title"
    :message="request.options.message"
    :confirm-label="request.options.confirmLabel"
    :cancel-label="request.options.cancelLabel"
    :tone="request.options.tone"
    @confirm="settle(request, true)"
    @cancel="settle(request, false)"
    @closed="closed(request)"
  />
</template>
