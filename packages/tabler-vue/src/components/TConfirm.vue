<script setup lang="ts">
import { computed, ref, useId, watch } from 'vue'
import { useTablerVue } from '../config/inject.js'
import type { TablerColor } from '../tokens/colors.js'
import TButton from './TButton.vue'
import TModal from './TModal.vue'

const open = defineModel<boolean>('open', { default: false })
const props = withDefaults(
  defineProps<{
    title: string
    message?: string | undefined
    confirmLabel: string
    cancelLabel?: string | undefined
    tone?: TablerColor | undefined
    busy?: boolean
    error?: string | undefined
  }>(),
  { busy: false },
)
const emit = defineEmits<{ confirm: []; cancel: []; closed: [] }>()
const { locale } = useTablerVue()
const descriptionId = useId()
const cancelButton = ref<{ $el: HTMLElement } | null>(null)
// The button stays mounted inside the portalled dialog while busy changes.
const dialog = computed(() => cancelButton.value?.$el.closest<HTMLElement>('[role="dialog"]') ?? null)

function cancel() {
  if (props.busy) return
  open.value = false
  emit('cancel')
}

function updateOpen(value: boolean) {
  if (!value) cancel()
}

watch(
  () => props.busy,
  (busy) => {
    if (typeof document === 'undefined' || !open.value) return
    const container = dialog.value
    if (!container) return
    const active = document.activeElement
    // Disabled elements lose focus asynchronously during the browser's focus fixup.
    if (busy && (!container.contains(active) || (active instanceof Element && active.matches(':disabled'))))
      container.focus({ preventScroll: true })
    else if (!busy && (active === container || active === document.body))
      cancelButton.value?.$el.focus({ preventScroll: true })
  },
  { flush: 'post' },
)
</script>

<template>
  <TModal
    :open="open"
    size="sm"
    :title="title"
    v-bind="{
      ...(tone === undefined ? {} : { status: tone }),
      ...(message ? { describedBy: descriptionId } : {}),
    }"
    :dismissible="!busy"
    initial-focus="[data-confirm-cancel]"
    @update:open="updateOpen"
    @closed="emit('closed')"
  >
    <div v-if="message" :id="descriptionId" class="text-secondary">{{ message }}</div>
    <div v-if="error" class="alert alert-danger mb-0" :class="{ 'mt-3': message }" role="alert">
      {{ error }}
    </div>
    <template #footer>
      <TButton ref="cancelButton" data-confirm-cancel :disabled="busy" @click="cancel">{{
        cancelLabel ?? locale.cancel
      }}</TButton>
      <TButton class="ms-auto" :color="tone ?? 'primary'" :loading="busy" @click="emit('confirm')">{{
        confirmLabel
      }}</TButton>
    </template>
  </TModal>
</template>
