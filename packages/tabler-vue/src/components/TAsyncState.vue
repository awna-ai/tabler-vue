<script setup lang="ts">
import { computed } from 'vue'
import TButton from './TButton.vue'
import type { AsyncState } from './async-state.js'
import { useTablerVue } from '../config/inject.js'

const props = defineProps<{
  state: AsyncState
  error?: string
  retrying?: boolean
  keepContent?: boolean
  emptyTitle?: string
  emptyText?: string
}>()
const emit = defineEmits<{ retry: [] }>()
defineSlots<{
  default?: () => unknown
  loading?: () => unknown
  empty?: () => unknown
  'empty-action'?: () => unknown
  error?: (props: { error: string; retry: () => void; retrying: boolean }) => unknown
  illustration?: () => unknown
}>()
const { locale } = useTablerVue()
const message = computed(() => props.error ?? locale.value.loadFailed)
function retry() {
  if (!props.retrying) emit('retry')
}
</script>

<template>
  <div :aria-busy="state === 'loading' ? 'true' : undefined">
    <slot v-if="state === 'loading'" name="loading">
      <div class="placeholder-glow" aria-hidden="true">
        <div><span class="placeholder col-12" /></div>
        <div><span class="placeholder col-9" /></div>
        <div><span class="placeholder col-6" /></div>
      </div>
      <span class="visually-hidden" role="status">{{ locale.loading }}</span>
    </slot>
    <slot v-else-if="state === 'empty'" name="empty">
      <div class="empty">
        <div v-if="$slots.illustration" class="empty-img"><slot name="illustration" /></div>
        <p class="empty-title">{{ emptyTitle ?? locale.noResults }}</p>
        <p v-if="emptyText !== undefined" class="empty-subtitle text-secondary">{{ emptyText }}</p>
        <div v-if="$slots['empty-action']" class="empty-action"><slot name="empty-action" /></div>
      </div>
    </slot>
    <template v-else-if="state === 'error'">
      <slot name="error" :error="message" :retry="retry" :retrying="!!retrying">
        <div class="alert alert-danger" role="alert">
          {{ message }}
          <TButton :aria-disabled="retrying ? 'true' : undefined" @click="retry">
            <span v-if="retrying" class="spinner-border spinner-border-sm" aria-hidden="true" />
            {{ locale.retry }}
          </TButton>
        </div>
      </slot>
      <slot v-if="keepContent" />
    </template>
    <slot v-else-if="state === 'ready'" />
  </div>
</template>
