<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { useTablerVue } from '../config/inject.js'
import { provideToast, type ToastHandle, type ToastOptions } from '../toast/inject.js'
import { toastPlacements, type ToastPlacement } from '../tokens/toast.js'
import TToast from './TToast.vue'

interface ToastRequest {
  id: number
  options: ToastOptions
  open: boolean
  shown: boolean
  rendered: boolean
  resolve(): void
}

const props = withDefaults(defineProps<{ placement?: ToastPlacement; max?: number }>(), {
  placement: 'bottom-end',
  max: 3,
})
defineSlots<{ default?(): unknown }>()
const { locale } = useTablerVue()
const requests = ref<ToastRequest[]>([])
let nextId = 0
let unmounted = false

const limit = computed(() => (Number.isFinite(props.max) ? Math.max(1, Math.floor(props.max)) : 1))
const placementClasses = computed(() =>
  Object.hasOwn(toastPlacements, props.placement)
    ? toastPlacements[props.placement]
    : toastPlacements['bottom-end'],
)

// A request shows once it is among the first `max`; it then stays rendered until its toast has left.
function showWaiting() {
  for (const request of requests.value.slice(0, limit.value)) {
    if (!request.shown) {
      request.shown = true
      request.open = true
    }
  }
}

// A raised max shows waiting toasts at once.
watch(limit, showWaiting)

function remove(request: ToastRequest) {
  requests.value = requests.value.filter((candidate) => candidate.id !== request.id)
  request.resolve()
  showWaiting()
}

function close(request: ToastRequest) {
  if (!requests.value.includes(request)) return
  // A toast closed before it rendered never runs its leave, so nothing would call remove().
  if (request.rendered) request.open = false
  else remove(request)
}

const closedHandle: ToastHandle = { close() {}, closed: Promise.resolve() }

provideToast({
  show(options) {
    if (typeof document === 'undefined' || unmounted) return closedHandle
    let resolve!: () => void
    const closed = new Promise<void>((done) => (resolve = done))
    const request: ToastRequest = {
      id: nextId++,
      options,
      open: false,
      shown: false,
      rendered: false,
      resolve,
    }
    requests.value.push(request)
    showWaiting()
    // The reactive copy, so a later close() reaches the rendered toast.
    const tracked = requests.value.at(-1) ?? request
    return {
      close: () => {
        close(tracked)
      },
      closed,
    }
  },
  clear() {
    for (const request of [...requests.value]) close(request)
  },
})

onBeforeUnmount(() => {
  unmounted = true
  for (const request of requests.value) request.resolve()
})
</script>

<template>
  <slot />
  <div
    class="toast-container position-fixed p-3"
    :class="placementClasses"
    role="region"
    :aria-label="locale.notifications"
  >
    <template v-for="request in requests" :key="request.id">
      <TToast
        v-if="request.shown"
        v-model:open="request.open"
        :message="request.options.message"
        :title="request.options.title"
        :meta="request.options.meta"
        :color="request.options.color"
        :intent="request.options.intent ?? 'status'"
        :autohide="request.options.autohide ?? true"
        :delay="request.options.delay ?? 5000"
        :dismissible="request.options.dismissible ?? true"
        @vue:mounted="request.rendered = true"
        @closed="remove(request)"
      />
    </template>
  </div>
</template>
