<script setup lang="ts">
import { onBeforeUnmount, ref, shallowRef, type Component, type Ref } from 'vue'
import { provideModal, type ModalHandle, type ModalOptions } from '../modal/inject.js'
import TModal from './TModal.vue'

interface ModalRequest {
  id: number
  component: Component
  options: ModalOptions
  // TModal's own props; an unset key is undefined, which takes TModal's default.
  modalProps: Record<string, unknown>
  open: Ref<boolean>
  // Set when its TModal's vnode mounts; one closed before then never shows, so never emits closed.
  // Reka renders the portal one job later; no caller path was found that settles in that gap.
  mounted: boolean
  resolve(value: unknown): void
}

defineSlots<{ default?(): unknown }>()
// A shallow list keeps each component definition and the caller's props object unproxied.
const requests = shallowRef<ModalRequest[]>([])
let nextId = 0
let unmounted = false

const modalKeys = ['size', 'status', 'blur', 'centered', 'scrollable', 'dismissible', 'initialFocus'] as const

function closedHandle(): ModalHandle {
  return { close() {}, result: Promise.resolve(undefined) }
}

// A promise settles once, so a later close keeps the first result.
function settle(request: ModalRequest, value: unknown) {
  request.open.value = false
  request.resolve(value)
  if (!request.mounted) closed(request)
}

provideModal({
  open(component, options) {
    if (typeof document === 'undefined' || unmounted) return closedHandle()
    const modalProps = Object.fromEntries(modalKeys.map((key) => [key, options[key]]))
    let request!: ModalRequest
    const result = new Promise<unknown>((resolve) => {
      request = { id: nextId++, component, options, modalProps, open: ref(true), mounted: false, resolve }
    })
    requests.value = [...requests.value, request]
    return {
      close: (value?: unknown) => {
        settle(request, value)
      },
      result,
    }
  },
  closeAll() {
    for (const request of requests.value) settle(request, undefined)
  },
})

function updateOpen(request: ModalRequest, value: boolean) {
  if (!value) settle(request, undefined)
}

function closed(request: ModalRequest) {
  requests.value = requests.value.filter((candidate) => candidate.id !== request.id)
}

onBeforeUnmount(() => {
  unmounted = true
  for (const request of requests.value) settle(request, undefined)
})
</script>

<template>
  <slot />
  <TModal
    v-for="request in requests"
    :key="request.id"
    v-bind="request.modalProps"
    :title="request.options.title"
    :open="request.open.value"
    @update:open="(value: boolean) => updateOpen(request, value)"
    @closed="closed(request)"
    @vue:mounted="request.mounted = true"
  >
    <component
      :is="request.component"
      v-bind="request.options.props"
      @close="(value?: unknown) => settle(request, value)"
    />
    <template v-if="request.options.footer" #footer>
      <component
        :is="request.options.footer"
        v-bind="request.options.props"
        @close="(value?: unknown) => settle(request, value)"
      />
    </template>
  </TModal>
</template>
