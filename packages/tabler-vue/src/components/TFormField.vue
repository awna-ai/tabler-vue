<script setup lang="ts">
import { computed, useId } from 'vue'
import { provideFormField } from '../form/field.js'
import { fieldFeedback } from '../tokens/form.js'

const props = withDefaults(
  defineProps<{
    label?: string | undefined
    hint?: string | undefined
    feedback?: string | undefined
    invalid?: boolean | undefined
    valid?: boolean | undefined
    required?: boolean | undefined
    controlId?: string | undefined
  }>(),
  {
    label: undefined,
    hint: undefined,
    feedback: undefined,
    invalid: false,
    valid: false,
    required: false,
    controlId: undefined,
  },
)
defineSlots<{
  default?: (props: {
    id: string
    describedBy: string | undefined
    invalid: boolean
    valid: boolean
    required: boolean
  }) => unknown
  label?: () => unknown
}>()

const generatedId = useId()
const id = computed(() => props.controlId || generatedId)
const hintId = computed(() => id.value + '-hint')
const feedbackId = computed(() => id.value + '-feedback')
const invalid = computed(() => props.invalid)
const valid = computed(() => !props.invalid && props.valid)
const required = computed(() => props.required)
// Feedback shows only with a state to explain, and the control is described by what shows.
const feedbackClass = computed(() =>
  props.feedback ? (invalid.value ? fieldFeedback.invalid : valid.value ? fieldFeedback.valid : '') : '',
)
const describedBy = computed(
  () =>
    [feedbackClass.value ? feedbackId.value : '', props.hint ? hintId.value : ''].filter(Boolean).join(' ') ||
    undefined,
)
const slotProps = computed(() => ({
  id: id.value,
  describedBy: describedBy.value,
  invalid: invalid.value,
  valid: valid.value,
  required: required.value,
}))
provideFormField({ id, describedBy, invalid, valid, required })
</script>

<template>
  <div class="mb-3">
    <label v-if="label || $slots.label" :class="required ? 'form-label required' : 'form-label'" :for="id">
      <slot name="label">{{ label }}</slot>
    </label>
    <slot v-bind="slotProps" />
    <div v-if="feedbackClass" :id="feedbackId" :class="feedbackClass">{{ feedback }}</div>
    <div v-if="hint" :id="hintId" class="form-text">{{ hint }}</div>
  </div>
</template>
